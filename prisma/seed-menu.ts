import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { parse } from "csv-parse/sync";
import path from "path";

const prisma = new PrismaClient();

// ── Parse CSV ─────────────────────────────────────────────────────────

function parsePrice(raw: string): number {
  return parseInt(raw.replace(/[^0-9]/g, ""), 10) || 0;
}

type OptionGroupRaw = {
  groupName: string;
  selectionMin: number;
  selectionMax: number;
  options: Array<{ name: string; price: number }>;
};

function parseOptionGroup(raw: string): OptionGroupRaw | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parts = trimmed.split("##");
  if (parts.length < 3) return null;

  const groupName = parts[0].trim();
  const [minStr, maxStr] = parts[1].split("-");
  const selectionMin = parseInt(minStr, 10) || 0;
  const selectionMax = parseInt(maxStr, 10) || 1;

  const options = parts[2]
    .split("#")
    .filter(Boolean)
    .map((opt) => {
      const idx = opt.lastIndexOf(":");
      if (idx === -1) return { name: opt.trim(), price: 0 };
      return {
        name: opt.slice(0, idx).trim(),
        price: parseInt(opt.slice(idx + 1), 10) || 0,
      };
    });

  return { groupName, selectionMin, selectionMax, options };
}

type CSVRow = {
  "*ItemName": string;
  "Normal Price": string;
  "Grab Price": string;
  "Gofood Price": string;
  "*CategoryName": string;
  Description: string;
  Photo1: string;
  OptionGroup1: string;
  OptionGroup2: string;
  OptionGroup3: string;
  OptionGroup4: string;
  OptionGroup5: string;
  OptionGroup6: string;
};

async function main() {
  const csvPath = path.join(__dirname, "..", "BBC-MENU-DATA.csv");
  const csvRaw = readFileSync(csvPath, "utf8");
  const rows: CSVRow[] = parse(csvRaw, { columns: true, skip_empty_lines: true });

  console.log(`📄 Parsed ${rows.length} items from CSV\n`);

  // ── Step 1: Collect all unique modifier groups + options ──────────
  const groupMap = new Map<
    string,
    { selMin: number; selMax: number; options: Map<string, number> }
  >();

  for (const row of rows) {
    for (const col of [
      "OptionGroup1", "OptionGroup2", "OptionGroup3",
      "OptionGroup4", "OptionGroup5", "OptionGroup6",
    ] as const) {
      const parsed = parseOptionGroup(row[col]);
      if (!parsed) continue;

      if (!groupMap.has(parsed.groupName)) {
        groupMap.set(parsed.groupName, {
          selMin: parsed.selectionMin,
          selMax: parsed.selectionMax,
          options: new Map(),
        });
      }
      const group = groupMap.get(parsed.groupName)!;
      for (const opt of parsed.options) {
        group.options.set(opt.name, opt.price);
      }
    }
  }

  // ── Step 2: Upsert modifier groups + options ─────────────────────
  console.log(`🔧 Upserting ${groupMap.size} modifier groups...\n`);
  const modifierIdMap = new Map<string, string>(); // groupName → DB id

  for (const [groupName, groupData] of Array.from(groupMap.entries())) {
    const modifier = await prisma.modifier.upsert({
      where: { name: groupName },
      update: { selectionMin: groupData.selMin, selectionMax: groupData.selMax },
      create: { name: groupName, selectionMin: groupData.selMin, selectionMax: groupData.selMax },
    });
    modifierIdMap.set(groupName, modifier.id);
    console.log(`  ✅ ${groupName} (${groupData.selMin}-${groupData.selMax}) → ${modifier.id}`);

    for (const [optName, optPrice] of Array.from(groupData.options.entries())) {
      // Check if option exists for this modifier
      const existing = await prisma.modifierOption.findFirst({
        where: { modifierId: modifier.id, name: optName },
      });
      if (existing) {
        await prisma.modifierOption.update({
          where: { id: existing.id },
          data: { priceDelta: optPrice },
        });
      } else {
        await prisma.modifierOption.create({
          data: { modifierId: modifier.id, name: optName, priceDelta: optPrice },
        });
      }
      const priceLabel = optPrice > 0 ? `+Rp ${optPrice.toLocaleString()}` : "FREE";
      console.log(`     • ${optName}: ${priceLabel}`);
    }
  }

  // ── Step 3: Upsert categories ────────────────────────────────────
  console.log(`\n📂 Upserting categories...`);
  const categoryNames = Array.from(new Set(rows.map((r) => r["*CategoryName"].trim())));
  const categoryIdMap = new Map<string, string>();

  for (const catName of categoryNames) {
    const cat = await prisma.category.upsert({
      where: { name: catName },
      update: {},
      create: { name: catName },
    });
    categoryIdMap.set(catName, cat.id);
    console.log(`  ✅ ${catName} → ${cat.id}`);
  }

  // ── Step 4: Upsert products + link modifiers ─────────────────────
  console.log(`\n🍵 Upserting ${rows.length} products...`);

  for (const row of rows) {
    const name = row["*ItemName"].trim();
    const basePrice = parsePrice(row["Normal Price"]);
    const grabPrice = parsePrice(row["Grab Price"]);
    const gojekPrice = parsePrice(row["Gofood Price"]);
    const categoryId = categoryIdMap.get(row["*CategoryName"].trim()) ?? null;
    const description = row.Description?.trim() || null;
    const imageUrl = row.Photo1?.trim() || null;

    // Collect modifier groups for this product
    const productGroups: Array<{ groupName: string; sortOrder: number }> = [];
    for (let i = 1; i <= 6; i++) {
      const parsed = parseOptionGroup(row[`OptionGroup${i}` as keyof CSVRow]);
      if (parsed) {
        productGroups.push({ groupName: parsed.groupName, sortOrder: i });
      }
    }
    const hasModifiers = productGroups.length > 0;

    const product = await prisma.product.upsert({
      where: { name },
      update: {
        basePrice,
        grabPrice,
        gojekPrice,
        categoryId,
        description,
        imageUrl,
        hasModifiers,
      },
      create: {
        name,
        basePrice,
        grabPrice,
        gojekPrice,
        categoryId,
        description,
        imageUrl,
        hasModifiers,
      },
    });

    // Link modifiers via junction table
    for (const pg of productGroups) {
      const modifierId = modifierIdMap.get(pg.groupName);
      if (!modifierId) continue;

      await prisma.$executeRawUnsafe(
        `INSERT INTO product_modifiers (id, product_id, modifier_id, sort_order)
         VALUES (UUID(), ?, ?, ?)
         ON DUPLICATE KEY UPDATE sort_order = VALUES(sort_order)`,
        product.id,
        modifierId,
        pg.sortOrder
      );
    }

    const modLabel = hasModifiers ? `(${productGroups.map((g) => g.groupName).join(", ")})` : "(no modifiers)";
    console.log(`  ✅ ${name} — Rp ${basePrice.toLocaleString()} ${modLabel}`);
  }

  console.log(`\n🎉 Done! ${rows.length} products, ${groupMap.size} modifier groups, ${categoryNames.length} categories.`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());


import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log("Starting cleanup of duplicate inventory items...");

  // Find all items
  const allItems = await prisma.inventoryItem.findMany({
    orderBy: { createdAt: 'asc' }
  });

  const seenNames = new Map<string, string>(); // name -> id of the first one seen
  const duplicatesToDelete: string[] = [];

  for (const item of allItems) {
    const normalizedName = item.name.trim().toLowerCase();
    if (seenNames.has(normalizedName)) {
      console.log(`Found duplicate: "${item.name}" (ID: ${item.id}). Original ID: ${seenNames.get(normalizedName)}`);
      duplicatesToDelete.push(item.id);
    } else {
      seenNames.set(normalizedName, item.id);
    }
  }

  if (duplicatesToDelete.length === 0) {
    console.log("No duplicates found.");
    return;
  }

  console.log(`Deleting ${duplicatesToDelete.length} duplicate items...`);

  // Delete related records for these specific duplicates
  await prisma.stock.deleteMany({
    where: { inventoryItemId: { in: duplicatesToDelete } }
  });
  await prisma.recipeDetail.deleteMany({
    where: { inventoryItemId: { in: duplicatesToDelete } }
  });
  await prisma.transferItem.deleteMany({
    where: { inventoryItemId: { in: duplicatesToDelete } }
  });
  await prisma.purchaseOrderItem.deleteMany({
    where: { inventoryItemId: { in: duplicatesToDelete } }
  });
  await prisma.stockOpname.deleteMany({
    where: { inventoryItemId: { in: duplicatesToDelete } }
  });
  await prisma.stockLedger.deleteMany({
    where: { inventoryItemId: { in: duplicatesToDelete } }
  });
  await prisma.modifierOption.updateMany({
    where: { inventoryItemId: { in: duplicatesToDelete } },
    data: { inventoryItemId: null }
  });

  // Finally delete the inventory items themselves
  const deleteResult = await prisma.inventoryItem.deleteMany({
    where: { id: { in: duplicatesToDelete } }
  });

  console.log(`Successfully deleted ${deleteResult.count} items.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

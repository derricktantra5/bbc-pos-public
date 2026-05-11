# Project: BBC Integrated Ecosystem (Micro-ERP)

> **Note:** This is the public snapshot of a thesis project (Big Brew Coffee Integrated Ecosystem). For the full project context, see [README.md](./README.md).

## Commands
```bash
npm run dev           # Start dev server (Next.js)
npm run build         # prisma generate + next build
npm run build:mobile  # Build for Capacitor (Android APK)
npm run start         # Start production server
npm run lint          # ESLint check
npx prisma migrate dev --name <name>   # Create & apply new migration
npx prisma db seed    # Seed COA and base data
npx prisma studio     # Visual DB browser
```

## Architecture

**3 Device Targets, 1 Backend (MySQL via Prisma)**

| Route Group | Target | Notes |
|---|---|---|
| `src/app/(backoffice)/` | Desktop Browser (Owner/Manager/Finance) | Sidebar layout, data-dense tables, charts |
| `src/app/(pos)/` | Tablet Android via Capacitor | No sidebar, cashless-only, landscape |
| `src/app/(mobile)/` | Employee Phone (PWA) | Mobile-first, portrait, touch-only |

**Key Directories**
```
src/
  app/
    (backoffice)/     # CRUD, Finance, HR, Reports, Supply Chain
    (pos)/            # POS engine, Shift, Attendance, Opname, Transfer, Batch
    (mobile)/         # Mirror of Device 1 tools (standalone PWA)
    api/              # Next.js Route Handlers (REST endpoints)
  components/         # Shared modals and UI components
  lib/                # Singleton Prisma client, utilities
prisma/
  schema.prisma       # Source of truth for all DB models
  seed.ts             # Seed employees, products, COA
docs/                 # Architecture rules — read before changing anything
```

## Conventions

**Components & Routing**
- App Router only — do NOT use `src/pages/`
- Add `"use client"` only when the component uses hooks, event listeners, or browser APIs
- API handlers live in `src/app/api/.../route.ts` using `export async function GET/POST(request: Request)`

**Database**
- Always use the singleton from `src/lib/prisma.ts` — never instantiate `new PrismaClient()` directly (causes HMR connection leaks)
- `prisma/schema.prisma` is the single source of truth — never invent columns without updating it first
- Moving Average Cost updates ONLY on `POReceipt` creation, not on PO creation

**UI & Design System**
- Colors: `bg-[#142751]` (dark navy primary), `text-[#eff0de]` (cream), `text-[#FFD700]` (gold accent)
- Icons: `lucide-react` only — no other icon libraries
- Modals: always use `useAlert()` from `@/components/ui/AlertContext` — never use native `alert()` or `confirm()`
- Cards: `className="bg-white rounded-xl shadow-md border border-gray-300"`
- Primary buttons: `className="bg-bbc-primary text-white rounded-lg font-bold shadow-md active:scale-95 transition-all duration-150"`

**Business Logic (Critical)**
- Ojol (Grab/Gojek): use `grabPrice` / `gojekPrice` from `Product` — never `basePrice` for OTA orders
- Loyalty tiers: Cup 3 → 25% off, Cup 7 → 50% off, Cup 10 → free
- Payroll: `Net = baseSalary + bonuses - (lateDays × fine) - sum(UNPAID CashAdvances)`; mark kasbon as `PAID` on payroll generation
- Opname loss: auto-create `Waste Expense` = `lossQty × averageCost`, log to `StockLedger` as `OPNAME_LOSS`
- Void/Refund: requires a non-empty `voidReason` string; must rollback stock AND reverse the double-entry journal

**Finance (Double-Entry)**
- COA groups: `OPERATIONAL`, `MARKETING`, `HR`, `ASSET` only
- `ASSET` expenses go to Balance Sheet (not Income Statement)
- Revenue = `SUM(Transaction.totalGross)`, COGS snapshotted into `Transaction.cogsTotal` at checkout
- Financial statements read purely from `JournalEntry` / `JournalLine`

## Watch Out For

- **No cash drawer.** The café is 100% cashless. Never implement cash float logic or open-tab flows
- **Capacitor + Server Components:** Never import `@capacitor/core` into Server Components — use dynamic imports or `if (typeof window !== 'undefined')` guards
- **Prisma connection leaks:** HMR will cause "Too many connections" if you instantiate `PrismaClient` outside of `src/lib/prisma.ts`
- **Stock location scoping:** All stock deductions (sales, opname, transfer) must target the correct `locationId` — never deduct globally
- **Temp scripts:** Delete any helper `.js` / `.ts` scripts from the root directory immediately after use — don't leave clutter
- **Static assets:** Use `<Image />` from `next/image`. Logo paths: `/assets/images/bbc_logo_white.png` (dark bg), `/assets/images/bbc_logo_dark.png` (light bg)
- **TypeScript:** Strict mode is on — no unused imports, ever
- **Buffer threshold is strict `<`**, never `<=` — item exactly at buffer is NOT under-buffer
- **Stock unit display:** show `purchaseUnit` (BOTTLE/KG/GALON) when set, fall back to `unit`
- **Per-location buffer:** use `Stock.bufferLimit` first, fall back to `InventoryItem.minStock` — never use only global minStock for location-aware alerts
- **Member phone format:** DB stores phones as `62XXXXXXXXXX` — always normalize `08xxx` → `62xxx` before any DB lookup (QR scan, search, etc.)
- **Search APIs return arrays always** — never return a single object; return `[]` not 404 when nothing found
- **React hooks before early return:** all `useEffect` / `useRef` / `useCallback` must be declared before any `if (!isOpen) return null` guard
- **MySQL ALTER TABLE:** Some MySQL 8.0.x versions do not support `IF NOT EXISTS` in `ALTER TABLE` — omit it in migration SQL
- **WhatsApp sends:** primary channel via local CLI agent (env: `OPENCLAW_WA_GROUP`), falls back to Fonnte (env: `FONNTE_TOKEN`)
- **PO source tagging:** pass `source: "replenishment"` when creating POs from the replenishment page so they show the badge in PO list
- **useEffect dependency arrays:** include all variables read inside the effect to avoid stale closure bugs

## Inventory Conventions

- `unit` = recipe unit (gram/ml/pcs) — used for recipe deduction calc
- `purchaseUnit` = display label in UI (PCS/BOTTLE/PACK/etc) — falls back to `unit` if null
- `unitsPerPkg` = recipe units per `purchaseUnit` (e.g., 1000g per pcs for 1L bottle items)
- `caseSize` = `purchaseUnit`s per case/dus. 1 = no case tier
- Stock storage at smallest unit (`purchaseUnit`); recipe deduction divides by `unitsPerPkg`
- Receive flow uses `caseSize` to allow DUS-input with auto-conversion

## Variant Modifier Wiring (Example)

When a single product SKU varies via modifier options (e.g., "Hot Tea" with Earl Grey / Green Tea / Mixed Berry tea bag variants), the recipe deduction goes through the **modifier option → inventory item** mapping rather than the product recipe. This avoids double-deduct when the product's base recipe and the variant both define the same item.

Pattern:
- Product has NO recipe entry for the variant item
- Modifier option carries the `inventoryItemId` + `qty` to deduct
- Use this for any future product where the SKU varies but the base product is shared

## Inventory COA Mapping (Location-Aware)

Inventory journal entries use location-aware COAs:
- `AS-07 Inventory Cafe` for cafe-location operations
- `AS-08 Inventory Gudang` for warehouse-location operations
- `AS-09 Prepaid Inventory` for advance payment to suppliers
- Legacy `INV-01 Inventory Asset` is fallback only — newly written code should NOT post to INV-01

Balance sheet API (`/api/finance/balance-sheet`) buckets `INV-01 + AS-07 + AS-08` together as "inventory".

## Direct Receive (Off-PO)

`/mobile/direct-receive` page lets barista receive walk-in deliveries that bypass PO flow. Posts to `/api/inventory/direct-receive` which auto-creates synthetic `PurchaseOrder` (source=`direct_receive`, isPrepaid=true) + `POReceipt` + journal (Dr AS-07/AS-08 / Cr CASH-01).

## Environment Variables

Required for runtime:
- `DATABASE_URL` — MySQL connection string for primary DB
- `MEMBER_DB_HOST`, `MEMBER_DB_USER`, `MEMBER_DB_PASSWORD`, `MEMBER_DB_NAME` — separate membership DB
- `NEXTAUTH_SECRET`, `NEXTAUTH_URL` — NextAuth configuration
- `OPENCLAW_WA_GROUP`, `OPENCLAW_WA_INVENTORY`, `OPENCLAW_WA_BARISTA` — WhatsApp routing per channel (optional)
- `FONNTE_TOKEN` — fallback WhatsApp provider token (optional)
- `MEMBERSHIP_API_URL` — base URL of membership sync endpoint

# Project: BBC Integrated Ecosystem (Micro-ERP)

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

## AGENTS.md — Wajib Di-update

Setiap kali ada perubahan yang relevan untuk WA bot atau agent internal, **selalu update `AGENTS.md`**:
- Endpoint API baru atau berubah
- Field DB baru (schema change)
- Perubahan business logic (satuan, harga, konversi)
- Token / auth mechanism berubah
- Bug fix yang mengubah cara data dibaca

`AGENTS.md` adalah referensi utama untuk semua agent/bot yang consume BBC POS API.

## Watch Out For

- **No cash drawer.** The café is 100% cashless. Never implement cash float logic or open-tab flows
- **Capacitor + Server Components:** Never import `@capacitor/core` into Server Components — use dynamic imports or `if (typeof window !== 'undefined')` guards
- **Prisma connection leaks:** HMR will cause "Too many connections" if you instantiate `PrismaClient` outside of `src/lib/prisma.ts`
- **Stock location scoping:** All stock deductions (sales, opname, transfer) must target the correct `locationId` — never deduct globally
- **Temp scripts:** Delete any helper `.js` / `.ts` scripts from the root directory immediately after use — don't leave clutter
- **Static assets:** Use `<Image />` from `next/image`. Logo paths: `/assets/images/bbc_logo_white.png` (dark bg), `/assets/images/bbc_logo_dark.png` (light bg)
- **TypeScript:** Strict mode is on — no unused imports, ever
- **Buffer threshold is strict `<`**, never `<=` — item exactly at buffer is NOT under-buffer
- **Stock unit display:** always show `purchaseUnit` (BOTTLE/KG/GALON), not `unit` (gram) — in WA messages, UI labels, PO items
- **Per-location buffer:** use `Stock.bufferLimit` first, fall back to `InventoryItem.minStock` — never use only global minStock for location-aware alerts
- **Member phone format:** DB stores phones as `62XXXXXXXXXX` — always normalize `08xxx` → `62xxx` before any DB lookup (QR scan, search, etc.)
- **Search APIs return arrays always** — never return a single object; return `[]` not 404 when nothing found
- **React hooks before early return:** all `useEffect` / `useRef` / `useCallback` must be declared before any `if (!isOpen) return null` guard
- **MySQL ALTER TABLE:** VPS MySQL version does not support `IF NOT EXISTS` in `ALTER TABLE` — omit it in migration SQL
- **WA sends via OpenClaw first** (group broadcasts, no target param) → falls back to Fonnte; set `OPENCLAW_WA_GROUP` env var on VPS
- **PO source tagging:** pass `source: "replenishment"` when creating POs from the replenishment page so they show the badge in PO list
- **useEffect dependency arrays:** include all variables read inside the effect to avoid stale closure bugs

## Current Status

Phases 1–8 complete (membership + QR scanner done). Active work:
- **Phase 9:** CI/CD (GitHub Actions → Hostinger VPS), Capacitor Android build, offline caching, UAT
- **Replenishment page** live at `/inventory/replenishment` — transfer + PO suggestion flow fully operational

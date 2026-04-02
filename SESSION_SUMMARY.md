# Session Summary — 2026-04-03

## What Was Built / Fixed This Session

---

### 1. WA Notification Bug Fix (`/api/inventory/opname/route.ts`)
**Problem:** STOK MENIPIS message included items where `stock === buffer` (`<=` instead of `<`), showed "gram" instead of purchase unit, used global `minStock` instead of per-location `bufferLimit`.

**Fix:**
- `<=` → `<` (strict under-buffer only)
- Threshold: `Stock.bufferLimit` first, fall back to `InventoryItem.minStock`
- Display unit: `purchaseUnit` (BOTTLE/KG/GALON), not `unit` (gram)

---

### 2. OpenClaw WA Integration (`src/lib/openclaw.ts` + `src/lib/fonnte.ts`)
**New:** `sendViaOpenClaw()` sends directly via `openclaw message send` CLI on VPS — no Claude token cost, ~0.5s latency.

**Flow:** group broadcast → try OpenClaw first → fall back to Fonnte if fails.

**VPS `.env`:** `OPENCLAW_WA_GROUP=120363371297387338@g.us`
**WA account:** `+6285121201783`
**Internal group:** `120363371297387338@g.us`

---

### 3. Replenishment Page (`/inventory/replenishment`)
**New backoffice page** — unified view for stock replenishment decisions.

**3 sections:**
1. **Transfer dari Gudang** — items where warehouse can cover cafe shortage; editable qty; single batch `POST /api/inventory/transfers`
2. **Saran Pembelian (PO)** — items needing new stock from supplier; checkboxes per item + per supplier group; pre-fill qty = shortage + buffer (2× target); `POST /api/purchase-orders` per supplier with `source: "replenishment"`
3. **Gudang Perlu Reorder** — warehouse items also under buffer; same PO flow; re-checked after transfer

**New API:** `GET /api/inventory/replenishment?cafeId=&warehouseId=` — see AGENTS.md §4 for response shape.

---

### 4. PO Source Tagging
**DB:** Added `source String?` column to `purchase_orders` table.
**Migration:** `prisma/migrations/20260403000000_add_po_source/migration.sql`
**UI:** POs created from Replenishment page show `♻ Replenishment` badge in `/inventory/purchase-orders`.

---

### 5. Member QR Bug Fix (`src/components/pos/QRScannerModal.tsx`)
**Problem:** QR stores phone as `08XXXXXXXXXX`, DB has `62XXXXXXXXXX` → lookup always failed. Also `Array.isArray` check broke when API returned single object.

**Fix:**
- Normalize: `phone.startsWith("0") ? "62" + phone.slice(1) : phone`
- Handle response: `Array.isArray(result) ? result : (result?.id ? [result] : [])`

---

### 6. Member Search Overhaul (`/api/members/search` + `LoyaltyModal`)
**API changes:**
- Empty query → top 7 by `cupCount desc` (instead of 400 error)
- Always returns array (never single object, never 404)
- `take: 7`, sorted by most stamps

**LoyaltyModal phone tab:**
- Opens with top 7 members immediately (no search needed)
- Live debounced search (300ms) as user types
- Scrollable list `max-h-64`, sorted by stamps
- Cup count shown as badge on each row
- State reset (phone, results, error) on modal close

---

## Files Changed

| File | Change |
|---|---|
| `src/app/api/inventory/opname/route.ts` | Fix buffer threshold + unit display |
| `src/lib/openclaw.ts` | **New** — OpenClaw WA sender |
| `src/lib/fonnte.ts` | Try OpenClaw first for group broadcasts |
| `src/app/api/inventory/replenishment/route.ts` | **New** — replenishment data API |
| `src/app/(backoffice)/inventory/replenishment/page.tsx` | **New** — replenishment UI |
| `src/app/(backoffice)/layout.tsx` | Added Replenishment nav link |
| `prisma/schema.prisma` | Added `source` field to PurchaseOrder |
| `prisma/migrations/20260403000000_add_po_source/` | Migration for source column |
| `src/app/api/purchase-orders/route.ts` | Pass `source` field on PO create |
| `src/app/(backoffice)/inventory/purchase-orders/page.tsx` | Replenishment badge |
| `src/app/api/members/search/route.ts` | Always-array, top-7, no 404 |
| `src/components/pos/QRScannerModal.tsx` | Phone normalization + response handling |
| `src/components/pos/LoyaltyModal.tsx` | Live search, top 7 on open |

---

## VPS / Deploy Notes

- Branch: `polish`
- VPS: `76.13.19.113`, app at `/var/www/bbc-pos`, PM2 `bbc-pos`
- MySQL: `mysql -u bbc -p'BigBrew2025!' bbc_pos`
- SSH key: `/Users/user/.ssh/bbc_vps`
- `.env` on VPS: add `OPENCLAW_WA_GROUP=120363371297387338@g.us` if not already set
- MySQL ALTER TABLE: VPS version does NOT support `IF NOT EXISTS` — omit from migration SQL

---

## Pending / Future

- Phase 9: CI/CD (GitHub Actions → VPS), Capacitor Android build, offline caching, UAT
- Members page in backoffice may need refresh to reflect new sort order

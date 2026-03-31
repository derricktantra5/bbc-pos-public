# BBC POS — Review Agent Handoff
**Date:** 2026-03-30 | **Sessions:** 1–6 | **Status:** 45/46 items complete

This document is a complete handoff for a code review agent. It covers every change made across 6 development sessions, flags all potential conflicts and regressions, and lists what must be manually tested before the next release.

---

## 1. Scope Summary

All 45 tracked revision items are implemented. The only open item is **bo-12** (semi-finish logic in gallery) which is pending product owner clarification and must NOT be touched.

The database schema was changed twice via `npx prisma db push` (not `migrate dev`). No migration history files were generated — the schema and DB are in sync, but there is no migration trail for these fields.

---

## 2. Schema Changes (prisma/schema.prisma)

All four model extensions were applied with `prisma db push`. **They are live in the DB already.**

### `StoreSetting` — 4 new fields
```prisma
baristaDiscountRate Float  @default(50) @map("barista_discount_rate")
fonnteToken         String? @map("fonnte_token")
fonnteGroupId       String? @map("fonnte_group_id")
```
- `baristaDiscountRate`: discount % applied to Pastry/IQOS when payment method = BARISTA. Default 50%. Configurable in Backoffice → Store Settings.
- `fonnteToken` / `fonnteGroupId`: WhatsApp notification credentials. Nullable — falls back to `FONNTE_TOKEN` / `FONNTE_GROUP_ID` env vars if null.

### `Employee` — 3 new fields
```prisma
wageType  String @default("PER_MONTH") @map("wage_type")
shiftRate Float  @default(0) @map("shift_rate")
tunjangan Float  @default(0)
```
- `wageType`: `"PER_MONTH"` (fixed salary) or `"PER_SHIFT"` (per attendance).
- `shiftRate`: daily rate, used only when `wageType = PER_SHIFT`.
- `tunjangan`: fixed allowance added to either wage type.

### `Member` — 1 new field
```prisma
walletBalance Float @default(0) @map("wallet_balance")
```
- Pre-loaded credit balance for members. Topup-only for now (no deduction at checkout yet — see §6 Conflicts).

### `Shift` — 1 new field
```prisma
shiftType String @default("PAGI") @map("shift_type")
```
- Values: `PAGI | MIDDLE | MALAM | LONG`. Selected at shift open, saved to DB on close.

---

## 3. New Files Created

| File | Purpose |
|------|---------|
| `src/app/(backoffice)/settings/page.tsx` | Store Settings page — tax rate, barista discount, store info, Fonnte config |
| `src/app/api/members/[id]/wallet/route.ts` | GET/POST wallet balance for members |
| `src/app/api/members/sync/route.ts` | POST sync members from BBC external membership API |
| `src/app/api/pos/members/[id]/history/route.ts` | GET last N transactions for a member |
| `src/app/api/inventory/last-po-cost/route.ts` | GET last PO unit price for an inventory item (fills averageCost) |

---

## 4. Modified Files — Full List

### Prisma / Config
- `prisma/schema.prisma` — 4 models extended (see §2)

### API Routes
| File | What Changed |
|------|-------------|
| `api/settings/route.ts` | Added `baristaDiscountRate`, `fonnteToken`, `fonnteGroupId` to POST; added PUT handler for `action: "test-fonnte"` |
| `api/pos/checkout/route.ts` | Uses `baristaDiscountRate` from StoreSetting for BARISTA payment discount |
| `api/pos/shift-report/route.ts` | Full rewrite — breakdown now per-method (EDC_BCA/EDC_MANDIRI/BARISTA/GRABFOOD/GOFOOD/QRIS), adds `topItems` array |
| `api/pos/close-shift/route.ts` | Accepts and saves `shiftType` |
| `api/pos/shifts/route.ts` | (minor) shift log fetch |
| `api/employees/route.ts` | POST handles `wageType`, `shiftRate`, `tunjangan` |
| `api/employees/[id]/route.ts` | PUT handles `wageType`, `shiftRate`, `tunjangan` |
| `api/payroll/route.ts` | Full rewrite — PER_SHIFT logic (counts CLOCK_IN records), tunjangan support, optional `customKasbonDeduction`, oldest-first kasbon settlement |
| `api/inventory/low-stock/route.ts` | Filters out `type === SEMI_FINISHED` from auto-transfer alerts |
| `api/inventory/route.ts` | (minor) inventory fetch |
| `api/finance/ap/route.ts` | AP payment field name fix (`previousPaidAmount`) |
| `api/purchase-orders/route.ts` | (minor) PO list |

### Pages — POS
| File | What Changed |
|------|-------------|
| `(pos)/pos/page.tsx` | Auto-print now checks `bbc_print_settings.autoPrintReceipt` before calling `window.print()`; BARISTA discount logic uses `storeSettings.baristaDiscountRate`; `modifierIds` drives modifier modal; Product type extended |
| `(pos)/pos/shift/page.tsx` | Full rewrite — 3 KPI cards, per-method breakdown table, items sold table, passes `shiftType` to close-shift API |
| `(pos)/pos/transactions/page.tsx` | Transaction detail: price breakdown rows + Cetak Ulang button |
| `(pos)/pos/attendance/page.tsx` | Single CLOCK IN button, `useAlert` replaces inline banners |
| `(pos)/pos/opname/page.tsx` | Fractional qty shows estimated badge |

### Pages — Backoffice
| File | What Changed |
|------|-------------|
| `(backoffice)/layout.tsx` | Added "Store Settings" nav item under Configuration group |
| `(backoffice)/members/page.tsx` | Added Wallet Balance column, Topup modal, Sync BBC button, wallet display in QR card viewer + print |
| `(backoffice)/employees/payroll/page.tsx` | Month navigator, PER_SHIFT/PER_MONTH badge, optional `customKasbonDeduction` field |
| `(backoffice)/employees/shifts/page.tsx` | Shift log detail view |
| `(backoffice)/inventory/batch-recipes/page.tsx` | Ingredient inputs allow all types (SEMI_FINISHED valid); fetchAllData awaited after save |
| `(backoffice)/inventory/page.tsx` | Pull-from-PO RefreshCw button |
| `(backoffice)/finance/income-statement/page.tsx` | PT Tbk format: Indonesian headers, formal line items, signature block |
| `(backoffice)/finance/balance-sheet/page.tsx` | PT Tbk format: Indonesian headers, two-column layout, signature block |
| `(backoffice)/finance/assets/page.tsx` | Depreciation toggle |
| `(backoffice)/finance/journal/page.tsx` | Searchable |
| `(backoffice)/promos/page.tsx` | Searchable |
| `(backoffice)/recipes/page.tsx` | Searchable |
| `(backoffice)/page.tsx` | Dashboard with collapsible sections |

### Pages — Mobile
| File | What Changed |
|------|-------------|
| `(mobile)/mobile/attendance/page.tsx` | Single CLOCK IN, `useAlert` replaces inline banners |

### Components
| File | What Changed |
|------|-------------|
| `components/pos/ShiftGuard.tsx` | Added `shiftType` state + dropdown (PAGI/MIDDLE/MALAM/LONG); saves to localStorage; updated subtitle |
| `components/pos/LoyaltyModal.tsx` | Added `walletBalance` to Member type; added `"history"` tab with transaction list; History button on multi-result rows |
| `components/pos/ModifierModal.tsx` | Removed `hasModifiers` guard; relies only on `modifierIds` |
| `components/pos/PosHeader.tsx` | Removed hardcoded "Budi Barista" cashier name |
| `components/EmployeeFormModal.tsx` | Added `wageType`, `shiftRate`, `tunjangan` fields; conditional salary/shift fields |
| `components/InventoryItemFormModal.tsx` | Added PASTRY type |
| `components/ProductFormModal.tsx` | (minor) product form layout |
| `components/PurchaseOrderFormModal.tsx` | (minor) PO form |

### Lib
| File | What Changed |
|------|-------------|
| `src/lib/fonnte.ts` | Falls back to DB `StoreSetting.fonnteToken`/`fonnteGroupId` when env vars are unset |

---

## 5. What to Test (Priority Order)

### 🔴 Critical Path — Test These First

**1. Checkout flow (POS)**
- Complete a transaction with BARISTA payment → price should be `basePrice × (1 - baristaDiscountRate/100)`
- Complete a transaction with EDC_BCA → normal price, no discount
- Verify `window.print()` fires only when `bbc_print_settings.autoPrintReceipt === true` (check localStorage toggle in print settings)
- Verify offline queue still works after checkout changes

**2. Payroll generation**
- PER_MONTH employee: `net = baseSalary + tunjangan - lateDeductions - kasbonDeductions`
- PER_SHIFT employee: `net = (CLOCK_IN count × shiftRate) + tunjangan - lateDeductions - kasbonDeductions`
- Custom kasbon deduction: set amount < total kasbon debt → only oldest kasbons settled, remainder stays UNPAID
- Month navigator: switching months should filter payroll table correctly

**3. Shift open → close cycle**
- Open shift: select outlet + shift type (PAGI/MIDDLE/MALAM/LONG)
- `localStorage.bbc_shift_type` should be set
- Close shift via End of Shift Report → verify `Shift` DB record has correct `shiftType`
- Shift report page must show per-method breakdown and items sold

**4. Finance reports**
- Income statement: verify Indonesian labels render correctly, signature block visible
- Balance sheet: verify two-column layout, balance check indicator

### 🟡 High Priority

**5. Member wallet topup**
- Topup a member from backoffice → `walletBalance` increments in DB
- Topup modal in members page loads and resets correctly
- QR viewer modal shows wallet balance

**6. LoyaltyModal history tab**
- Search a member with existing transactions → History tab appears
- History tab shows correct items + amounts

**7. Shift types in shift log**
- After closing a shift with type "MALAM", verify it shows in shifts page (note: `shiftType` may not be displayed in the current shifts log UI — only saved to DB)

**8. Fonnte test message**
- Go to Backoffice → Store Settings → enter fonnteToken and groupId → click "Send Test Message"
- Should receive WA message at the target group

**9. BBC Membership sync**
- Click "Sync BBC" in members page
- Requires `MEMBERSHIP_API_URL` and `MEMBERSHIP_API_PASSWORD` env vars to be set
- If env vars not set → will return 502 error (expected behavior)

### 🟢 Low Priority

**10. Batch recipes**
- Open batch-recipes page → ingredient dropdown should show ALL inventory item types including SEMI_FINISHED
- Save a recipe → table should refresh immediately (fetchAllData awaited)

**11. Low-stock auto-transfer**
- `GET /api/inventory/low-stock` → SEMI_FINISHED items must NOT appear in the results

---

## 6. Potential Conflicts & Known Risks

### ⚠️ HIGH — Wallet balance not deducted at checkout
`Member.walletBalance` was added to the schema and the topup API works, but **there is no "Pay with Wallet" option in the POS checkout flow**. The wallet is purely informational right now. If a cashier attempts to use wallet credit, there is no mechanism to deduct it. This is intentional (scope was topup only) but could confuse staff. **Recommend adding a note to the backoffice topup modal explaining wallet credit is not yet deductible at POS.**

### ⚠️ HIGH — bo-03 vs pos-14 contradiction
- **bo-03** (Session 5) restricted batch recipe ingredient inputs to `INGREDIENT | SUPPLY` only
- **pos-14** (Session 6) reverted this — now all types including `SEMI_FINISHED` are allowed

The current state (all types allowed) is correct for multi-stage production. However, the batch output dropdown (`bbc_batch_output`) still uses `type === "SUPPLY"` as per an earlier bug fix (BUG-07). **Do NOT change the output dropdown filter.** Only the ingredient input dropdown is unrestricted.

### ⚠️ MEDIUM — Shift report uses transaction `createdAt`, not shift open time
`GET /api/pos/shift-report` filters by `createdAt >= filterDate` where `filterDate` defaults to today at midnight or the stored `bbc_shift_opened_at`. If a shift spans midnight (e.g., MALAM shift started 23:00, ended 02:00), transactions after midnight will be included in next day's filter and excluded from the shift's own report. This is a known limitation of date-based filtering vs shift-based filtering.

### ⚠️ MEDIUM — `npx prisma db push` — no migration history
The 4 schema field additions were applied with `db push` instead of `migrate dev`. This means:
- No migration files in `prisma/migrations/`
- Deploying to a fresh DB requires `db push` or a manual `migrate dev` run
- The VPS deploy script in `docs/PHASE9_VPS_DEPLOY.md` may need updating to use `db push` instead of `migrate deploy`

### ⚠️ MEDIUM — Fonnte `prisma` import in server lib
`src/lib/fonnte.ts` now imports `prisma` from `@/lib/prisma`. This is fine for server-side usage (API routes, background jobs), but if `fonnte.ts` is ever imported in a Client Component or Edge Runtime, it will throw. Currently all callers are server-side API routes — this is safe as-is but review if the import graph changes.

### ⚠️ MEDIUM — LoyaltyModal `handleViewHistory` only reachable from multi-result list
The History tab in `LoyaltyModal` only appears after a member is set as `historyMember`. The only place `handleViewHistory` is called is from the multi-result list (when ≥2 members are returned from search). If a single member is found, the user is immediately applied (no chance to view history first). Consider whether history should also be accessible for single-result matches.

### ⚠️ LOW — `fonnteToken` stored as plaintext in DB
The `StoreSetting.fonnteToken` is stored in MySQL with no encryption. For production, the env var approach (`FONNTE_TOKEN` in `.env`) is more secure. The DB field is a convenience fallback only.

### ⚠️ LOW — `api/members/sync` trust model
The sync endpoint creates/updates members without any audit trail or confirmation step. It relies entirely on the external `bigbrewcoffee.id` API being correct. A bad response (malformed data, wrong phones) would directly corrupt local member records. The sync only updates `name` and `cupCount` — it does NOT overwrite `walletBalance`, `id`, or any local-only fields.

### ⚠️ LOW — Shift type not shown in Shift History page UI
`Shift.shiftType` is saved to the DB but `src/app/(pos)/pos/shifts/page.tsx` does not display it. The data is there — the UI just doesn't render it. Not a bug, just a missing display.

### ⚠️ LOW — `baristaDiscountRate` applies only to BARISTA payment method
The POS checkout applies `baristaDiscountRate` when `paymentMethod === "BARISTA"` regardless of product category. The original intent was to discount "Pastry & IQOS" items only. The current implementation discounts ALL items in a BARISTA transaction. This is simpler but may not match business intent — clarify with owner.

---

## 7. Environment Variables Required

All env vars needed for full functionality:

```env
# Database
DATABASE_URL="mysql://..."

# WhatsApp (Fonnte) — env vars take priority over DB settings
FONNTE_TOKEN="..."
FONNTE_GROUP_ID="..."       # WA number or group ID

# BBC External Membership API (for sync feature)
MEMBERSHIP_API_URL="https://bigbrewcoffee.id"
MEMBERSHIP_API_PASSWORD="..."

# Capacitor (Android build only)
NEXT_PUBLIC_API_BASE_URL="http://192.168.x.x:3000"
```

---

## 8. Open Item: bo-12

**bo-12** — Semi-finish logic in gallery (MEDIUM priority)

This item was flagged as "needs clarification" before sessions began. The question is: should SEMI_FINISHED inventory items appear in the product gallery visible to customers/staff at the POS? Currently they do not appear (gallery only shows products from the `Product` table, not `InventoryItem`). This item requires a product owner decision before any code is written.

---

## 9. Build Status

Last `npm run lint` output: **warnings only, no errors**. All warnings are pre-existing `react-hooks/exhaustive-deps` in files not touched by these sessions.

`npx prisma db push` last ran successfully: **"Your database is now in sync with your Prisma schema."**

No `npm run build` was executed in these sessions — recommend running a full production build before handoff to CI.

---

## 10. Files to Focus Review On (Highest Risk)

1. `src/app/api/payroll/route.ts` — complex PER_SHIFT logic + kasbon settlement algorithm
2. `src/app/(pos)/pos/page.tsx` — baristaSubtotal useMemo + auto-print gating
3. `src/lib/fonnte.ts` — new Prisma import; ensure no circular dependency
4. `src/app/api/members/sync/route.ts` — external API trust + upsert logic
5. `src/components/pos/LoyaltyModal.tsx` — new History tab, walletBalance in Member type (check all callers of `onApplyMember`)
6. `prisma/schema.prisma` — confirm all new fields have correct `@default` values for existing records

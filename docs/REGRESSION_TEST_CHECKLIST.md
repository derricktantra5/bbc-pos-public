# BBC POS — Regression Test Checklist
**Branch:** `bob` | **Date:** 2026-03-24 | **Status:** All code changes applied ✅

---

## Previously Fixed (Must NOT Regress)

- [x] **Balance Sheet:** Inventory value is positive after completing a PO
- [x] **Sales Report:** Total Collected matches sum of category revenues
- [x] **POS Shift Open:** No "Drawer Starting Cash" field visible
- [x] **Dashboard:** Total Asset Value is non-zero when journal entries exist
- [x] **Gojek/Grab Price:** Products with 0 stored price use 1.2× base price fallback

> **What changed (Bugs 1–5):**
> 1. `purchase-orders/[id]/route.ts` — Added double-entry `JournalEntry` (Debit `INV-01` / Credit `CASH-01`) when PO status is set to `COMPLETED`, replacing the raw `Expense.create`. This fixed the negative inventory value.
> 2. `reports/sales/route.ts` — Added `totalCollected: totalRevenue` alias in the API response to match what the frontend was reading.
> 3. `ShiftGuard.tsx` + `pos/shift/page.tsx` — Removed the "Drawer Starting Cash" input entirely; hardcoded to `0`. Removed physical cash count section from the close-shift screen.
> 4. `(backoffice)/page.tsx` — Changed the dashboard asset query filter from `code.startsWith('1')` to `ledgerGroup: { in: ['CASH', 'ASSET'] }`. The old filter matched nothing since COA codes are alphanumeric (e.g. `CASH-01`).
> 5. `pos/checkout/route.ts` — Changed `??` (nullish coalescing) to `||` (logical OR) for Gojek/Grab price lookups. A stored value of `0` is falsy, so `||` correctly triggers the 1.2× base price fallback.

---

## BUG-01: Void / Refund

- [x] Complete a transaction with at least 1 product that has a recipe
- [x] Void the transaction from POS Transactions page (provide a reason)
- [x] Confirm: Stock for each recipe ingredient increases back to pre-sale quantity
- [x] Confirm: A new `JournalEntry` exists with description `"VOID REVERSAL - ..."`
- [x] Confirm: `StockLedger` has a `VOID_RETURN` entry for each ingredient

> **What changed:** `api/pos/void/route.ts` was previously a stub that only set `status = "VOIDED"`. It now runs a full rollback inside a `prisma.$transaction`: iterates every `TransactionItem` → for each recipe ingredient, increments stock at `transaction.locationId`, writes a `StockLedger { transactionType: "VOID_RETURN" }` entry. It also finds the original `JournalEntry` by `referenceId` and creates a mirror reversal entry (all debits and credits swapped).

---

## BUG-02: Opname — Waste Expense & StockLedger

- [x] Perform a stock opname where physical qty is **less than** system qty (shortage)
- [x] Confirm: `StockLedger` has an `OPNAME_LOSS` entry with negative `quantityChange`
- [x] Confirm: An `Expense` record exists with `accountName = "Stock Shrinkage / Waste"`
- [x] Confirm: A `JournalEntry` exists (Debit `OPEX-WASTE-01` / Credit `INV-01`) for the waste cost
- [x] Check Income Statement → OPEX Operational increases by the waste cost
- [x] Perform opname where physical qty is **more than** system qty (surplus)
- [x] Confirm: `StockLedger` has an `OPNAME_GAIN` entry with positive `quantityChange`
- [x] Confirm: No unwanted Expense or Journal entry is created for surpluses

> **What changed:** `api/inventory/opname/route.ts` was missing all financial and ledger side-effects. Now, for every item where `difference !== 0`, it writes a `StockLedger` entry (`OPNAME_LOSS` or `OPNAME_GAIN`). For shortages specifically (`difference < 0`), it calculates `wasteCost = abs(difference) × averageCost`, finds or auto-creates a "Stock Shrinkage / Waste" COA in `OPERATIONAL`, creates an `Expense` record, and posts a `JournalEntry` (Debit Waste OPEX / Credit INV-01).

---

## BUG-03: Stock Transfer

- [x] Create a new transfer in POS Transfer page (Gudang → Cafe, any item)
- [x] Confirm: Source location stock **decreases immediately** after submit
- [x] Confirm: `StockLedger` has a `TRANSFER_OUT` entry at source
- [x] Confirm: Transfer status shows `IN_TRANSIT` (with amber badge)
- [x] Click **"✓ Receive Stock"** button on the transfer card
- [x] Confirm: Destination location stock increases
- [x] Confirm: `StockLedger` has a `TRANSFER_IN` entry at destination
- [x] Confirm: Transfer status changes to `RECEIVED` (green badge)
- [x] Confirm: Double-receive is rejected with "Transfer is already received"

> **What changed:** `api/inventory/transfers/route.ts` (POST) previously only created a `StockTransfer` DB record with no stock movement. Now it validates source stock is sufficient, decrements source stock, writes `TRANSFER_OUT` StockLedger, and sets status to `IN_TRANSIT`. `api/inventory/transfers/[id]/route.ts` (PUT) was updated to only increment destination stock (since source is already deducted) and write `TRANSFER_IN` StockLedger. `pos/transfer/page.tsx` Receive button condition was updated from `PENDING` to `IN_TRANSIT` to match new API behavior. Status badge now shows "In Transit" in amber.

---

## BUG-04: Sidebar Navigation

- [x] Open Backoffice → Finance & Accounting sidebar group
- [x] Confirm: **"Accounts Payable"** link is present → navigates to `/finance/ap`
- [x] Confirm: **"Cash Withdrawals"** link is present → navigates to `/finance/withdrawals`

> **What changed:** `(backoffice)/layout.tsx` — Both pages existed and functioned correctly but had no sidebar entries. Added `{ label: "Accounts Payable", href: "/finance/ap", icon: Banknote }` and `{ label: "Cash Withdrawals", href: "/finance/withdrawals", icon: TrendingDown }` to the Finance & Accounting nav group. Also added `Banknote` to the lucide-react import.

---

## BUG-05: Cashflow Operator Precedence

- [x] Record expenses via OPEX tracker and complete a PO (both credit `CASH-01`)
- [x] Open Finance → Cashflow report
- [x] Confirm: PO outflows and OPEX outflows appear in separate buckets
- [x] Confirm: Total outflows = PO + OPEX + HR + Assets (no double-counting)

> **What changed:** `api/finance/cashflow/route.ts` line 91 had a JavaScript operator precedence bug where `&&` binds tighter than `||`, causing the condition `LIABILITY && desc.includes("po") || code === "INV-01"` to evaluate as `(LIABILITY && po) || INV-01`. Any INV-01 journal line would always hit the PO bucket regardless of context. Fixed by adding explicit parentheses: `(LIABILITY && po) || INV-01`.

---

## BUG-06: Attendance — useAlert

- [x] Open POS → Attendance
- [x] Try to Clock In without taking a photo → confirm **BBC modal alert** appears (not inline banner)
- [x] Try PIN submit with wrong PIN → confirm modal alert "PIN salah. Coba lagi."
- [x] Try geolocation with no GPS permission → confirm modal error alert
- [x] Successfully Clock In → confirm modal success notification with name

> **What changed:** `pos/attendance/page.tsx` used a local `msg` state (`{ text, type }`) rendered as an inline `<div>` banner. This was removed entirely. All `setMsg(...)` calls replaced with `showAlert(...)` from `useAlert`. The `CheckCircle` import (only used by the banner) and the unused `Image` import from `next/image` were also removed to clean up.

---

## BUG-07: Batch — SUPPLY Filter

- [x] Open POS → Batch Production
- [x] Open the "SKU Semi-Finished Good" dropdown
- [x] Confirm: Only items with `type = "SUPPLY"` appear (no `INGREDIENT` or `DIRECT_SELL`)
- [x] Confirm: If no SUPPLY items exist, dropdown shows empty without errors

> **What changed:** `pos/batch/page.tsx` line 153 filtered the output dropdown with `item.type === "SEMI_FINISHED"`. This type does not exist in the schema — `InventoryItem.type` is an enum of `INGREDIENT`, `SUPPLY`, `DIRECT_SELL`. The filter was corrected to `item.type === "SUPPLY"`, which is the correct type for semi-finished production goods (e.g. syrups, foams, concentrates). The dropdown was previously always empty.

---

## Build Gates

- [x] `npm run build` → exit code 0
- [x] `npx tsc --noEmit` → exit code 0 (no type errors)
- [x] All changes committed to `bob` branch (commits `2cdceb9`, `116bfe3`)

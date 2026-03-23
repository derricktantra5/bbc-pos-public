# BBC POS — Regression Test Checklist
**Branch:** `bob` | **Date:** 2026-03-24

## Previously Fixed (Must NOT Regress)
- [ ] **Balance Sheet:** Inventory value is positive after completing a PO
- [ ] **Sales Report:** Total Collected matches sum of category revenues
- [ ] **POS Shift Open:** No "Drawer Starting Cash" field visible
- [ ] **Dashboard:** Total Asset Value is non-zero when journal entries exist
- [ ] **Gojek/Grab Price:** Products with 0 stored price use 1.2× base price fallback

## BUG-01: Void / Refund
- [ ] Complete a transaction with at least 1 product that has a recipe
- [ ] Void the transaction from POS Transactions page (provide a reason)
- [ ] Confirm: Stock for each recipe ingredient increases back to pre-sale quantity
- [ ] Confirm: A new JournalEntry exists in the DB with description "VOID REVERSAL - ..."
- [ ] Confirm: `StockLedger` has a `VOID_RETURN` entry for each ingredient

## BUG-02: Opname — Waste Expense & StockLedger
- [ ] Perform a stock opname where physical qty is **less than** system qty (shortage)
- [ ] Confirm: `StockLedger` has an `OPNAME_LOSS` entry with negative `quantityChange`
- [ ] Confirm: An `Expense` record exists with accountName "Stock Shrinkage / Waste"
- [ ] Confirm: A `JournalEntry` exists (Debit OPEX-WASTE-01 / Credit INV-01) for the waste cost
- [ ] Check Income Statement → OPEX Operational should increase by the waste cost
- [ ] Perform opname where physical qty is **more than** system qty (surplus)
- [ ] Confirm: `StockLedger` has an `OPNAME_GAIN` entry with positive `quantityChange`
- [ ] Confirm: No unwanted Expense or Journal entry for surpluses

## BUG-03: Stock Transfer
- [ ] Create a new transfer in POS Transfer page (from Gudang → Cafe, any item)
- [ ] Confirm: Source location stock decreases immediately
- [ ] Confirm: `StockLedger` has `TRANSFER_OUT` entry at source
- [ ] Confirm: Transfer status shows `IN_TRANSIT`
- [ ] Click "Receive" / trigger `PUT /api/inventory/transfers/[id]`
- [ ] Confirm: Destination location stock increases
- [ ] Confirm: `StockLedger` has `TRANSFER_IN` entry at destination
- [ ] Confirm: Transfer status shows `RECEIVED`
- [ ] Confirm: Double-receive is rejected ("Transfer is already received")

## BUG-04: Sidebar Navigation
- [ ] Open Backoffice → Finance & Accounting sidebar group
- [ ] Confirm: "Accounts Payable" link is present and navigates to `/finance/ap`
- [ ] Confirm: "Cash Withdrawals" link is present and navigates to `/finance/withdrawals`

## BUG-05: Cashflow Operator Precedence
- [ ] Record expenses via OPEX tracker and complete a PO (both hit `CASH-01`)
- [ ] Open Finance → Cashflow report
- [ ] Confirm: PO outflows and OPEX outflows are classified in separate buckets
- [ ] Confirm: Total outflows = PO + OPEX + HR + Assets (no double-counting)

## BUG-06: Attendance — useAlert
- [ ] Open POS → Attendance
- [ ] Try to Clock In without taking a photo → confirm BBC modal alert appears (not inline banner)
- [ ] Try to submit with wrong PIN → confirm modal alert "PIN salah"
- [ ] Successfully Clock In → confirm modal success notification

## BUG-07: Batch — SUPPLY Filter
- [ ] Open POS → Batch Production
- [ ] Open the "SKU Semi-Finished Good" dropdown
- [ ] Confirm: Only items with `type = SUPPLY` appear (no INGREDIENT or DIRECT_SELL items)
- [ ] Confirm: If no SUPPLY items exist, dropdown shows empty (not broken)

## Build Gates
- [ ] `npm run build` → exit code 0
- [ ] `npx tsc --noEmit` → exit code 0 (no type errors)

# BBC POS — Full QA & Consistency Audit Report
**Branch:** `bob` | **Audit Date:** 2026-03-24 | **Auditor:** Antigravity AI

> The 5 previously fixed issues (negative inventory, sales report Rp 0, shift cash field, dashboard asset, Ojol price) are excluded.

---

## BUG SUMMARY TABLE

| ID | Module | Severity | Status |
|----|--------|----------|--------|
| BUG-01 | Void/Refund — `/api/pos/void` | 🔴 CRITICAL | Open |
| BUG-02 | Opname — `/api/inventory/opname` | 🔴 HIGH | Open |
| BUG-03 | Stock Transfer — `/api/inventory/transfers` | 🔴 HIGH | Open |
| BUG-04 | Sidebar — Missing AP & Withdrawals links | 🟡 MEDIUM | Open |
| BUG-05 | Cashflow — Operator precedence bug | 🟡 MEDIUM | Open |
| BUG-06 | Attendance page — No useAlert; raw `setMsg` | 🟡 MEDIUM | Open |
| BUG-07 | Batch — Semi-finished dropdown not filtered | 🟡 MEDIUM | Open |
| BUG-08 | Income Statement — CASH-01 double-counted | 🟡 MEDIUM | Open |
| BUG-09 | Opname — Missing StockLedger entries | 🟡 MEDIUM | Open |
| BUG-10 | Transfer receive — Stock never moved to dest | 🔴 HIGH | Open |

---

## DETAILED FINDINGS

### BUG-01 — Void Route: No Stock Rollback, No Journal Reversal
**Module:** `src/app/api/pos/void/route.ts`  
**Severity:** 🔴 CRITICAL

**Repro Steps:**
1. Complete a transaction (stock deducted, journal posted)
2. Go to POS Transactions page, void the transaction

**Root Cause:**  
The void route only sets `status = "VOIDED"` and `voidReason`. It does NOT:
- Re-add stock for each sold item (COGS-based recipe rollback)
- Create a reversal journal entry (Credit CASH-01, Debit REV-01, etc.)

**Business Rule Violated:** `docs/3_business_logic_rules.md §9` — "Refund/Void: The system must automatically roll back stock to origin warehouse and reverse the journal."

**Fix Approach:**
- In the void route's transaction block, after marking the transaction VOIDED:
  1. Fetch all `TransactionItem` with their recipes via `product.recipes`
  2. For each ingredient used, create a positive StockLedger entry and increment `Stock.quantity`
  3. Fetch the linked `JournalEntry` via `transaction.journalEntryId`
  4. Create a mirror-reversal `JournalEntry` (swap debit/credit on all lines)

---

### BUG-02 — Opname: Missing Waste Expense Journal Entry
**Module:** `src/app/api/inventory/opname/route.ts`  
**Severity:** 🔴 HIGH

**Repro Steps:**
1. Do a stock opname where physical < system (shortage)
2. Check Income Statement → no Waste Expense appears

**Root Cause:**  
When `difference < 0` (physical qty less than system), the route correctly updates the stock to the physical quantity but never:
- Creates a `StockLedger` entry with `transactionType: "OPNAME_LOSS"`
- Creates an `Expense`/`JournalEntry` with `ledgerGroup: "OPERATIONAL"` for the waste cost (`lossQty * averageCost`)

**Business Rule Violated:** `docs/3_business_logic_rules.md §3` — "Any shortage (loss) is logged to StockLedger (OPNAME_LOSS) and financially mapped immediately as a Waste Expense."

**Fix Approach:**
After the stock update loop, for items where `difference < 0`:
1. Create `StockLedger { transactionType: "OPNAME_LOSS", quantityChange: difference, ... }`
2. Calculate waste cost = `Math.abs(difference) * inventoryItem.averageCost`
3. Find or create a COA (OPEX waste account), create `JournalEntry` (Debit OPEX / Credit INV-01)

---

### BUG-03 — Stock Transfer POST: Creates Record, Never Moves Stock
**Module:** `src/app/api/inventory/transfers/route.ts`  
**Severity:** 🔴 HIGH

**Repro Steps:**
1. Create a transfer from Gudang → Cafe for item X, qty 10
2. Check Gudang stock: unchanged (should have decreased by 10)
3. Check Cafe stock: unchanged (should have increased by 10)

**Root Cause:**  
The `POST` handler creates a `StockTransfer` record with status `PENDING` but never:
- Deducts stock from the source location
- Adds stock at the destination location
- Creates `StockLedger` entries for either side

There is no "receive transfer" route either — transfers are never finalized.

**Fix Approach:**
Add stock deduction at source on creation (or implement a separate `/api/inventory/transfers/[id]/receive` endpoint):
1. On POST: deduct `fromLocation` stock immediately, write StockLedger `TRANSFER_OUT` entry, set status `IN_TRANSIT`
2. Add a PATCH/PUT handler to "receive" the transfer: increment `toLocation` stock, write StockLedger `TRANSFER_IN` entry, set status `RECEIVED`

---

### BUG-04 — Sidebar Missing: Accounts Payable & Cash Withdrawals
**Module:** `src/app/(backoffice)/layout.tsx`  
**Severity:** 🟡 MEDIUM

**Repro Steps:**
1. Look at the Finance & Accounting sidebar group
2. Notice `/finance/ap` and `/finance/withdrawals` pages exist and function correctly, but there are no sidebar links to them

**Root Cause:**  
Both pages were built but their nav entries were never added to `navGroups` in `layout.tsx`.

**Fix Approach:**  
Add two items to the "Finance & Accounting" nav group:
- `{ label: "Accounts Payable", href: "/finance/ap", icon: Banknote }`
- `{ label: "Cash Withdrawals", href: "/finance/withdrawals", icon: TrendingDown }`

---

### BUG-05 — Cashflow API: Operator Precedence Bug
**Module:** `src/app/api/finance/cashflow/route.ts` line 91  
**Severity:** 🟡 MEDIUM

**Root Cause:**  
Line 91 reads:
```js
} else if (off.coa.ledgerGroup === "LIABILITY" && line.journalEntry.description.toLowerCase().includes("po") || off.coa.code === "INV-01") {
```
JavaScript's `&&` binds tighter than `||`, so this evaluates as:
```js
(LIABILITY && description.includes("po")) || (code === "INV-01")
```
Any INV-01 journal line (including PO receipts) will always be classified as `outflowPO`, even for non-PO entries. When cashless, the PO journal uses `CASH-01 → INV-01`, so the `INV-01` debit will always trip this clause, possibly double-counting outflows.

**Fix Approach:** Add explicit parentheses:
```js
} else if ((off.coa.ledgerGroup === "LIABILITY" && line.journalEntry.description.toLowerCase().includes("po")) || off.coa.code === "INV-01") {
```

---

### BUG-06 — Attendance Page: Uses `setMsg` Instead of useAlert
**Module:** `src/app/(pos)/pos/attendance/page.tsx`  
**Severity:** 🟡 MEDIUM

**Root Cause:**  
The attendance page uses a local `msg` state (`{ text: "", type: "" }`) rendered inline as a `<p>` tag rather than importing and using `useAlert`. This breaks the unified BBC alert/modal design system.

**Fix Approach:** Import `useAlert`, replace all `setMsg({ text, type })` calls with `showAlert(text, { type })`, remove the `msg` state and its rendered `<p>` tag.

---

### BUG-07 — Batch Page: Output Dropdown Shows All Inventory Items
**Module:** `src/app/(pos)/pos/batch/page.tsx`  
**Severity:** 🟡 MEDIUM

**Root Cause:**  
The "Target Output" dropdown populates from the full inventory list (`/api/inventory`) including ingredients and supplies. Per spec, batch production output should only be semi-finished products (type: `SUPPLY` or equivalent).

**Fix Approach:**  
Filter the output dropdown to only show items with `type !== "INGREDIENT"` or add a dedicated `type: "SEMI_FINISHED"` filter. (Coordinate with the `InventoryItem.type` enum: `INGREDIENT`, `SUPPLY`, `DIRECT_SELL`). Output should be `SUPPLY` only.

---

### BUG-08 — Income Statement: CASH-01 Leaks Into Asset Expenditure
**Module:** `src/app/api/finance/income-statement/route.ts` line 69  
**Severity:** 🟡 MEDIUM

**Root Cause:**  
The filter at line 69 excludes `INV-01` and `CASH-01` from the ASSET bucket, but it does not guard against `CASH-01` having `ledgerGroup: "CASH"`. Since the COA model's `ledgerGroup` is used, and `CASH-01` has group `"CASH"` (not `"ASSET"`), this guard is actually correct behavior — it will never hit. However, the bigger issue is that if someone creates a COA with ledgerGroup `ASSET` that isn't INV-01, it will reduce the asset bucket. This is a minor structural concern but the current code is correct.

> **RETRACTED — on closer inspection this is not a real bug. Marking as informational.**

---

### BUG-09 — Opname: Missing StockLedger Entries (Surpluses too)
**Module:** `src/app/api/inventory/opname/route.ts`  
**Severity:** 🟡 MEDIUM

**Root Cause:**  
Even when opname results in a match (no difference) or a surplus, there is no `StockLedger` record created. The history of opname adjustments is invisible from the stock ledger trail. Losses especially need a `OPNAME_LOSS` entry per business rule.

**Note:** This is part of BUG-02 scope — consolidated there.

---

### BUG-10 — Transfer: No "Receive" Route, Destination Stock Never Changes
**Module:** All transfer-related routes  
**Severity:** 🔴 HIGH

**Root Cause:**  
Beyond the POST issue in BUG-03, the current implementation has no receive endpoint. The backoffice and POS transfer UIs let users submit a transfer, which creates a `PENDING` StockTransfer, but there is no mechanism to:
- Accept/confirm the transfer on the receiving end
- Actually move stock from source to destination

This is merged into BUG-03 scope.

---

## EXCLUDED BUGS (Already Fixed)
1. ✅ Balance Sheet negative inventory
2. ✅ Sales Report `totalCollected` Rp 0
3. ✅ POS Shift starting cash input (cashless)
4. ✅ Dashboard total asset Rp 0
5. ✅ Gojek/Grab price = 0 fallback

---

## RISK SUMMARY
| Area | Risk Level | Notes |
|------|-----------|-------|
| Void/Refund | 🔴 Critical | Stock and ledger diverge on every void |
| Stock Transfer | 🔴 Critical | Stock never actually changes hands |
| Opname Waste | 🔴 High | Financial statements miss all waste costs |
| Sidebar links | 🟡 Medium | AP and Withdrawals inaccessible from nav |
| Cashflow parity | 🟡 Medium | PO classifiation may double-count |
| Attendance UX | 🟡 Low | Alert system inconsistency only |
| Batch output filter | 🟡 Low | UX only, data integrity not impacted |

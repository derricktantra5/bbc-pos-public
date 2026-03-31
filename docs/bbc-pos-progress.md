# BBC POS — Development Progress

46 items total | 45 done | 0 in-progress | 0 pending | 1 needs clarification

## Format for each session:
## [DATE] — [what you worked on]
### Done:
- [revision-id] — [title] — [brief note if needed]

### In Progress:
- [revision-id] — [title]

---

## Master Revision List

### ⏳ Pending — (0)

All items complete.

### ❓ Needs Clarification (1)

| ID | Priority | Title |
|---|---|---|
| bo-12 | MEDIUM | Semi-finish logic in gallery |

### ✅ Done (45)

| ID | Title | Notes |
|---|---|---|
| pos-02 | Extra modifier blank validation fix | Default is now null — no auto-selection |
| pos-04 | Remove starting drawer | Verified clean |
| pos-05 | After shift end: access all except POS terminal | ShiftGuard uses usePathname; only blocks /pos/pos |
| pos-07 | Tax settings configurable PPN | Stored in StoreSetting, applied on checkout |
| pos-10 | Remove cashier login | "Budi Barista" removed from PosHeader |
| pos-11 | Move discount into customize order | Promo selector in ModifierModal; removed inline cart input |
| pos-12 | Add notes when selecting payment method | Correct |
| pos-13 | Member search partial query | Partial phone + name supported |
| pos-15 | Sorting categories drag and drop | PATCH endpoint + sortOrder field added |
| pos-19 | Transaction detail: discount, tax, reprint | Price breakdown rows + Cetak Ulang button added |
| pos-20 | Transaction sidebar search | Correct |
| bo-04 | Accounts payable: pay debt fixed | Fixed field mismatch (previousPaidAmount) + defaulted method |
| bo-08 | Remove clock-out from all attendance | Removed from POS + mobile attendance pages |
| bo-09 | Shift logs: fix 0 values | API now computes salesCount + totalSales from transactions |
| bo-10 | Shift logs: pressable detail view | Clickable rows open modal with items sold + cash reconciliation |
| bo-13 | Edit product modal UI fix | Tailwind UI-style checkboxes + font fix |
| bo-14 | Recipes saved not showing | Code verified correct; needs live test |
| bo-16 | Purchase order detail view + pill colors | Fixed quantityOrdered API bug; added table headers |
| bo-17 | Dashboard main card collapsible | Per-card details/summary with payment breakdown |
| bo-18 | Finance assets depreciation toggle | Code logic correct; shows — if asset has 0 balance |
| pos-21 | Fix shift log details | Resolved by bo-10 (shift detail modal) |
| bo-01 | Recipe builder: searchable dropdown | Search input + type filter above ingredient table; filteredInventoryItems drives all row selects |
| bo-11 | Stocks: opened/half-used estimation label | Fractional sysQty shows ~qty + amber "est." badge in opname page |
| bo-15 | Supply: pastry category type | PASTRY added to InventoryItemFormModal, TYPE_COLORS, and filter dropdown |
| bo-20 | Inventory avg cost pull from last PO | RefreshCw button calls /api/inventory/last-po-cost; fills averageCost from latest PO unitPrice |
| pos-09 | Pastry take-away toggle | ShoppingBag toggle in cart when Pastry item present; appends "TAKE AWAY" to checkout notes |
| gl-01 | All tables searchable | Search added to promos, finance/journal, and finance/assets pages |
| pos-01 | Fix modifier selection not shown on cart | Removed hasModifiers guard in ModifierModal; modifierIds drives activeModifiers; added type to POS Product |
| pos-03 | EDC BCA/Mandiri split + Barista configurable pricing | EDC already split; baristaDiscountRate added to StoreSetting; configurable from Backoffice → Store Settings |
| pos-06 | Printer fail: auto-print + reprint alert | Auto-calls window.print() after checkout; toast directs to Transaction History → Cetak Ulang if failed |
| bo-02 | Semi-finish excluded from auto stock transfer | Low-stock API now filters type !== SEMI_FINISHED |
| bo-03 | Batch recipes: semi-finish only + saved refresh | Inputs filtered to INGREDIENT/SUPPLY only; fetchAllData awaited after save |
| bo-05 | Payroll per-month view | Month navigator with chevrons; table filtered by selected month; monthly total shown |
| bo-06 | Employee wage types: per-shift/per-month + tunjangan | wageType, shiftRate, tunjangan added to Employee schema; EmployeeFormModal updated; payroll API uses wageType |
| bo-07 | Kasbon: custom deduction per payroll | Optional customKasbonDeduction field in payroll form; API settles oldest kasbons first up to custom amount |
| pos-14 | Semi-finish in recipe builder & batch production | Reverted ingredient filter to allow all types; SEMI_FINISHED items valid inputs for multi-stage production |
| pos-18 | Shift report: payment methods + items sold | API split EDC→EDC_BCA/EDC_MANDIRI/BARISTA; topItems array added; page shows KPIs + breakdown table + items sold |
| pos-08 | Member purchase history in POS | New GET /api/pos/members/[id]/history; History tab in LoyaltyModal with transaction list |
| pos-17 | Fonnte auto-send fixed | fonnte.ts falls back to DB fonnteToken/fonnteGroupId; settings API handles save + test action; Settings page has Fonnte section |
| bo-19 | Finance report templates: PT Tbk format | Income statement + balance sheet rewritten with Indonesian headers, formal line items, signature block |
| new-03 | BBC membership sync | POST /api/members/sync upserts by phone from external BBC API; Sync BBC button in members page |
| pos-16 | Shift types: pagi/middle/malam/long | ShiftGuard dropdown added; shiftType saved to localStorage + DB via close-shift API |
| pos-22 | Auto-print respects setting | window.print() gated by localStorage bbc_print_settings.autoPrintReceipt |
| new-01 | Member wallet topup | POST/GET /api/members/[id]/wallet; Wallet column + Topup modal in members page |
| new-02 | Print member card | QR card print now shows cup count + wallet balance |

### 🎯 Status

All 45 items complete. Only bo-12 (semi-finish gallery logic) remains as needs-clarification.

---

## Daily Session Log

## 2026-03-30 — Session 1: POS fixes, backoffice UI polish, finance improvements, audit + re-fixes

### Done:
- pos-02 — Extra modifier blank validation fix — removed auto-selection, default is now null
- pos-04 — Remove starting drawer — verified correct
- pos-10 — Remove cashier login — removed "Budi Barista" from PosHeader
- pos-11 — Move discount into customize order — promo selector in ModifierModal from DB, removed cart inline input
- pos-12 — Add notes when selecting payment method — verified correct
- pos-20 — Transaction sidebar search — verified correct
- bo-13 — Edit product modal UI fix — styled Tailwind UI checkboxes, font fix
- bo-14 — Recipes saved not showing — code verified correct, awaiting live test
- bo-16 — Purchase order detail view + pill colors — fixed quantityOrdered bug + table headers
- bo-17 — Dashboard main card collapsible — per-card details/summary, sales breakdown by payment
- bo-18 — Finance assets depreciation toggle — verified logic correct

### In Progress:
- pos-01 — Fix modifier selection not shown on cart
- pos-03 — Fix payment methods EDC BCA & Mandiri + Barista configurable from backoffice
- bo-01 — Recipe builder searchable dropdown (completed in session 3)

---

## 2026-03-30 — Session 2: Shift logs, attendance, AP payment, ShiftGuard, transaction detail

### Done:
- bo-08 — Remove clock-out from all attendance — single CLOCK IN button only on POS + mobile
- bo-09 — Shift logs: fix 0 values — API computes salesCount/totalSales from transactions by time range; fixed field names (actualCash/expectedCash)
- bo-10 — Shift logs: pressable detail view — clickable rows open modal with items sold, cash reconciliation, shift times
- bo-04 — Accounts payable: pay debt fixed — field mismatch (`previousPaidAmount`) + missing `method` defaulted to BANK_TRANSFER
- pos-05 — After shift end: access all except POS terminal — ShiftGuard uses `usePathname`, only blocks `/pos/pos`
- pos-19 — Transaction detail: discount, tax, reprint — price breakdown rows (subtotal/discount/tax/total) + Cetak Ulang button

### In Progress:
- pos-01 — Fix modifier selection not shown on cart
- pos-03 — Fix payment methods EDC BCA & Mandiri + Barista configurable from backoffice

---

## 2026-03-30 — Session 3: Inventory pastry type, opname estimation, recipe search

### Done:
- bo-11 — Stocks: opened/half-used estimation label — fractional sysQty shows ~qty + amber "est." badge in opname
- bo-15 — Supply: pastry category type — PASTRY added to form, TYPE_COLORS (pink), and filter dropdown
- bo-01 — Recipe builder: searchable dropdown — search input + type filter above ingredient table; filteredInventoryItems drives all row selects

---

## 2026-03-30 — Session 4: Inventory pull-from-PO, take-away toggle, search audit

### Done:
- bo-20 — Inventory avg cost pull from last PO — new /api/inventory/last-po-cost endpoint + RefreshCw button in form
- pos-09 — Pastry take-away toggle — ShoppingBag button in cart, appears when Pastry in cart, appends "TAKE AWAY" to notes
- gl-01 — Tables searchable audit — added search bars to promos, finance/journal, finance/assets


---

## 2026-03-30 — Session 5: All HIGH priority fixes

### Done:
- pos-01 — Fix modifier selection not shown on cart — removed hasModifiers guard; modifierIds alone drives activeModifiers; added modifierIds + variants to POS Product type
- pos-03 — EDC split + Barista configurable — baristaDiscountRate added to StoreSetting schema (db push); settings + checkout APIs updated; new Backoffice → Store Settings page
- pos-06 — Printer fail alert — auto window.print() after checkout; toast with Transaction History reprint instruction
- bo-02 — Semi-finish excluded from opname auto-transfer — low-stock API filters type !== SEMI_FINISHED
- bo-03 — Batch recipes fix — ingredient inputs restricted to INGREDIENT/SUPPLY; fetchAllData awaited after save
- bo-05 — Payroll per-month view — month navigator (chevrons), table filtered to selected month, monthly net total in header
- bo-06 — Employee wage types — wageType/shiftRate/tunjangan in schema (db push); EmployeeFormModal updated; payroll API: PER_SHIFT = clockInCount × shiftRate + tunjangan
- bo-07 — Kasbon custom deduction — optional field in payroll form; API settles oldest kasbons first up to custom amount

---

## 2026-03-30 — Session 6: All remaining items (pos-14, pos-18, pos-08, pos-17, bo-19, new-01, new-02, new-03, pos-16, pos-22)

### Done:
- pos-14 — Semi-finish in batch recipes — reverted INGREDIENT/SUPPLY filter; all types allowed (SEMI_FINISHED valid multi-stage input)
- pos-18 — Shift report full breakdown — API: EDC_BCA/EDC_MANDIRI/BARISTA/GRABFOOD/GOFOOD/QRIS split + topItems; page: 3 KPI cards + payment table + items sold table + shift type passed to close-shift
- pos-08 — Member purchase history — GET /api/pos/members/[id]/history; History tab added to LoyaltyModal with full tx list (items, amounts, methods)
- pos-17 — Fonnte DB fallback — fonnte.ts reads DB when env vars absent; settings API saves fonnteToken/fonnteGroupId; test button in Store Settings
- bo-19 — Finance PT Tbk format — income-statement + balance sheet: Indonesian headers, formal line items, three-column signature block (Dirut/Keu/Akuntan)
- new-03 — BBC membership sync — POST /api/members/sync upserts members by phone from external BBC API; Sync BBC button in backoffice members page
- pos-16 — Shift types — ShiftGuard: PAGI/MIDDLE/MALAM/LONG dropdown; localStorage bbc_shift_type; saved to Shift.shiftType on close
- pos-22 — Auto-print setting — window.print() gated by bbc_print_settings.autoPrintReceipt from localStorage (default true)
- new-01 — Member wallet — POST/GET /api/members/[id]/wallet; Wallet Balance column + Topup modal in backoffice members page
- new-02 — QR card enhanced — member card print + viewer now shows cup count and wallet balance

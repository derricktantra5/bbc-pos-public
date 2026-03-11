# STRICT BUSINESS LOGIC ALGORITHMS
// AI INSTRUCTION: Follow these calculation rules strictly. Do not invent custom accounting formulas.

## 1. Smart Ojol Pricing & Transaction
- **Input & Calculation:** When payment method is GRABFOOD or GOFOOD, the system automatically recalculates the total gross based on the `Product.grab_markup` percentage set in the Backoffice.
- **Backend Sync:** The exact marked-up value is snapshotted into the transaction items.
- **Reporting:** When filtering `payment_method == GRABFOOD`, Backoffice calculates Platform Fee (e.g., 20%) as an Operational Expense, leaving the Net Sales accurate.

## 2. Inventory Deduction (Multi-Level / Batch)
- **Sale Event:** When a `Product` is sold, DO NOT deduct `Product`. Deduct the `InventoryItem` based on `RecipeDetail` linked to that product.
- **Foam/Semi-Finished Event:** Barista triggers "Batch Production" for Foam. System deducts Raw Milk and Sugar, and ADDS stock to `InventoryItem` type "SEMI_FINISHED" (Foam).
- **Stock Priority:** Deduction always happens at the `Location` where the POS/User is currently assigned.

## 3. Financial Statements (Cash Basis)
- **Revenue:** Sum of `Transaction.total_gross` (minus automatic discounts).
- **COGS:** Sum of (`RecipeDetail.quantity_needed` * `InventoryItem.average_cost`). This is snapshotted into `Transaction.cogs_total` at the time of sale.
- **Net Profit (Income Statement):** `Revenue` - `COGS` - `Expense (OPERATIONAL + MARKETING + HR)`.
- **Note:** `Expense` with ledger `ASSET` goes to the Balance Sheet, not Income Statement.

## 4. Payroll Logic
- `Net Payroll = Employee.base_salary + Bonuses - (Total Days Late * Fine Amount) - Sum(Kasbon where status == UNPAID)`.
- Upon Payroll generation, change Kasbon status to `PAID` and reset Kasbon Balance.

## 5. Stock Audit (Opname) & Alerts
- **Stock Opname:** Replaces the system quantity with the physical quantity input by the employee and logs the absolute difference (`difference = physicalQty - systemQty`). 
- **Fonnte WhatsApp Alerts:** Fired asynchronously `sendWhatsappMessage` in the background when any action (Opname, Transfer deduction) causes an item's current stock to fall below its `minStock` threshold.

## 6. Smart Loyalty
- **Cup Count:** Automatically increments per cup of Coffee/Non-Coffee purchased when a transaction is linked to a Member's Phone Number (`memberId`).
- **Discounts:** UI handles prompting cashiers when cup thresholds are met (e.g. Free Cup). The backend treats this as a standard transaction where `Transaction.totalGross` is naturally lower due to the applied discount on the cashier's end before submitting.

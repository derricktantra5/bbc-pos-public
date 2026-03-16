---
description: Business logic calculations, Ojol Markup, Kasbon, Modifiers
---
# STRICT BUSINESS LOGIC ALGORITHMS
// AI INSTRUCTION: Follow these calculation rules strictly. Do not invent custom accounting formulas.

## 1. Smart Ojol Pricing & Transaction
- **Input & Calculation:** When payment method is GRABFOOD or GOFOOD, the system automatically uses the `Product.grabPrice` or `Product.gojekPrice` instead of `basePrice`.
- **Backend Sync:** The exact sold value is snapshotted into the `TransactionItem.priceAtSale`. 
- **Payment Constraint:** No open bills allowed. Pay-at-order only. All orders are closed upon printing receipt / saving. Cashless operations only (no physical cash drawer/float calculations).

## 2. Supply Chain & Accounts Payable (PO)
- **Purchase Orders:** Have items and total amounts. Do not update stock immediately.
- **Partial Receiving ("20kg masuk gudang"):** Employees log a `POReceipt` with the exact physical amount received today. 
- **Moving Average Cost Trigger:** The `InventoryItem.averageCost` ONLY updates upon `POReceipt` creation. Formula: `NewAvgCost = ((CurrentStock * CurrentAvgCost) + (ReceivedQty * POUnitPrice)) / (CurrentStock + ReceivedQty)`.
- **Payments:** Handled via `APPayment` linked to the `POReceipt`, effectively drawing down Accounts Payable.

## 3. Inventory Deduction (Stock Ledger Base)
- **Sale Event:** When a `Product` is sold, deduct the `InventoryItem` based on `RecipeDetail`. Log exactly in `StockLedger` (transactionType: `SALE`).
- **Opname Shortage:** Fast opname with matches/differences. Any shortage (loss) is logged to `StockLedger` (transactionType: `OPNAME_LOSS`) and financially mapped immediately as a Waste Expense based on `Cost = lossQty * averageCost`.
- **Stock Priority:** Deduction always happens at the `Location` where the POS/User is currently assigned.

## 4. Financial Statements (Cash Basis & COA)
- **Chart of Accounts:** Must strictly belong to `OPERATIONAL`, `MARKETING`, `HR`, or `ASSET`.
- **Revenue:** Sum of `Transaction.totalGross`.
- **COGS:** Sum of (`RecipeDetail.quantityNeeded` * `InventoryItem.averageCost`). Snapshotted into `Transaction.cogsTotal` at checkout.
- **Net Profit (Income Statement):** `Revenue` - `COGS` - `Expense` (where ledgerGroup IN `OPERATIONAL, MARKETING, HR`).
- **Balance Sheet Additions:** `Expense` with ledgerGroup `ASSET` bypasses Income Statement and goes to Asset list.

## 5. Payroll Logic
- `Net Payroll = Employee.baseSalary + Bonuses - (Total Days Late * Fine Amount) - Sum(CashAdvance where status == UNPAID)`.
- Upon Payroll generation, change CashAdvance status to `PAID`.

## 6. Smart Loyalty
- **Cup Count:** Automatically increments per cup of Coffee/Non-Coffee purchased.
- **Discounts:** UI handles prompting cashiers when cup thresholds are met (e.g. Free Cup). The backend treats this as a standard transaction where `Transaction.totalGross` is natively lower due to applied discount on frontend.


## 9. REFUND & CASHLESS POLICY
- **100% Cashless:** Cafe tidak menerima uang tunai. Tidak ada laci kas. Tutup shift otomatis rekap dari bank/EDC/QRIS.
- **Refund/Void:** Pembatalan struk wajib mengisi string "Alasan Batal". Sistem akan otomatis membalikkan (rollback) stok ke gudang asal dan membalikkan jurnal di buku besar.


## 10. ADVANCED SUPPLY CHAIN LOGIC
- **PO Partial Receiving:** Kalkulasi Harga Rata-Rata (*Moving Average Cost*) di gudang HANYA berubah tepat pada saat fisik barang datang (Receive), dan hanya sebesar jumlah yang datang, BUKAN saat dokumen PO pertama dicetak.
- **PO Auto-Journal:** Ketika barang datang dan di-*Receive*, mesin otomatis membuat entri Jurnal (Debit: Asset Inventory Gudang, Kredit: Accounts Payable / Cash).

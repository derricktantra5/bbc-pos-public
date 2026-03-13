# DEVELOPMENT MASTER CHECKLIST & PHASES

## Phase 1 to Phase 6 (Completed)
- [x] Phase 1: Foundation, DB Setup, Layouts, Assets.
- [x] Phase 2: Master Data Management (Products, Inv, Employees, Members).
- [x] Phase 3: Inventory Engine (Moving Average, PO, Batch, Opname, Transfer, WA Alert).
- [x] Phase 4: HR, Attendance (Geo 100m) & Kasbon, Payroll PDF.
- [x] Phase 5: Smart POS Engine (Cart, OTA Markup, POS UI, Loyalty, Receipt, End of Shift).
- [x] Phase 6: Finance & Reporting (Opex, 3 Statements, Sales Report).

## Phase 7: System Perfection, Supply Chain & Master Data Expansion
- [x] DB & Setup: Migrate new schema (Location, Suppliers, COA, Category, Modifiers, AP, Ledger).
- [x] Master Data 1: UI CRUD Chart of Accounts (Operational, Marketing, HR, Asset) & Master Locations (+ Lat/Lng).
- [x] Master Data 2: UI CRUD Suppliers, Categories, Promo, Tax, Modifiers, Variants.
- [x] Core Form Changes: Product Form (gojekPrice, grabPrice, linked categories/modifiers). Inventory Form (type: INGREDIENT, SUPPLY, DIRECT_SELL, fixedCogs).
- [ ] Core Engine Adaptations: Update POS Checkout to log Ojol prices + fixedCogs (not just averageCost) and hook daily checkout logic into the exact double-entry `Ledger` mapped to newly made `COA` system. 
- [x] Global Enhancement: Input Search, & CSV Export feature in ALL tables. (Date Filter & Import pending)
- [ ] Advanced Supply Chain: PO with partial receive, mapping to AP (Accounts Payable), and specific supplier/gudang order routing.
- [ ] Advanced Finance: Accounts Payable UI (Pay debts). UI Cash Withdrawals (Dividends, Non-barista payroll).
- [ ] Stock Engine: Re-wire Opname & Transfer to log into StockMovementLedger. Map Opname loss strictly to Waste Expense.
- [ ] Fast Opname Mobile: View Expected Stock with a Match/Sesuai button.
- [ ] Smart Transfer Mobile: Auto-default location based on current POS, 1-click order items under buffer.
- [ ] POS V2: Smart Modal (Select Variants/Modifiers upon click). Digital Shift Module (Open/Close exact). Refund/Void transaction logging.

## Phase 8: Ecosystem Integration (Membership)
- [ ] Setup membership architecture based on external source code.
- [ ] POS QR Scanner integration for membership IDs.

## Phase 9: Hardware Deployment & Capacitor Build
- [ ] CI/CD Github Actions setup for Hostinger VPS.
- [ ] Capacitor Android Build process.
- [ ] Testing: Offline mode transaction caching.
- [ ] UAT (User Acceptance Testing) at the Cafe.
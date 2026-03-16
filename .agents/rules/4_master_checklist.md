---
description: Project Roadmap and Master Checklist Tracker
manual: true
---
# DEVELOPMENT MASTER CHECKLIST & PHASES

## Phase 1 to Phase 6 (Completed)
- [x] Phase 1: Foundation, DB Setup, Layouts, Assets.
- [x] Phase 2: Master Data Management (Products, Inv, Employees, Members).
- [x] Phase 3: Inventory Engine (Moving Average, PO, Batch, Opname, Transfer, WA Alert).
- [x] Phase 4: HR, Attendance (Geo 100m) & Kasbon, Payroll PDF.
- [x] Phase 5: Smart POS Engine (Cart, OTA Markup, POS UI, Loyalty, Receipt, End of Shift).
- [x] Phase 6: Finance & Reporting (Opex, 3 Statements, Sales Report).

## Phase 7: System Perfection, Supply Chain & Master Data Expansion

**7.1 Database & Master Data**
- [x] DB & Setup: Migrate new schema (Location, Suppliers, COA, Category, Modifiers, AP, Ledger).
- [x] Schema Polish: Add `description` to Product schema. 
- [x] COA Seeding: Inject strict Accounts: 
    - **Operational**: Maintenance, Transportation, Electricity, IPL, Store Supplies, Bank Administration, PB1, Tax, Water Expense, Ice Expense, Subscriptions, Rent Expenses, Other Expenses, R&D, Office Supplies.
    - **Marketing**: Ads, KOL, Printing Promotion, Decoration Expense, Marketing Item.
    - **HR**: Gaji Karyawan, Job Hiring, Employee Treats, Employee Uniform, Kasbon, Devidend.
    - **Assets**: Inventory, Equipment & Supplies, IQOS, Packaging, Asset, Refund, Koto Koto.
- [x] Master Data 1: UI CRUD Chart of Accounts & Master Locations (+ Lat/Lng).
- [x] Master Data 2: UI CRUD Suppliers, Categories (Dropdown style), Promo, Tax, Modifiers, Variants.
- [x] Master Data 3 (Detailed Links): Link individual `ModifierOptions` strictly to `InventoryItem` (so an "Extra Shot" correctly deducts 18g coffee beans). Add `Default Source` (Internal vs External Supplier) to Inventory items.
- [x] Master Data 4 (Asset & Capital): Create specialized Asset tracking UI linking Physical/Non-Physical assets to the Ledger, including an "Initial Capital (Modal Awal)" entry mechanism.
- [x] Core Form Changes: Product Form (gojekPrice, grabPrice). Inventory Form (type: INGREDIENT, SUPPLY, DIRECT_SELL, fixedCogs).

**7.2 Global Backoffice UI & Dashboard**
- [x] Global Enhancement: Input Search, & CSV Export feature in ALL tables.
- [x] Global Enhancement: Date Filters, Status Filters, & CSV **Import/Upload** for Data Tables (Bulk upload/Ojol CSV Generator with product descriptions).
- [x] UI Responsiveness: Fix sidebar and tables to render perfectly on mobile browser (Backoffice on-the-go).
- [x] Dashboard Upgrade: Implement Recharts/Chart.js. Add Heatmap (busiest hours), Top 5 items, and Total Asset Warehouse Value.
- [x] UI/UX Audit & Standardization: Replaced native alerts/confirms with useAlert context and unified premium modal styling across components.

**7.3 Core Engine Adaptations & Advanced Finance**
- [x] Core Engine (POS): Log explicit Ojol prices + fixedCogs. Replace 11% Tax with dynamic DB `Tax`. Calculate Modifier Add-on prices & COGS.
- [x] Core Engine (Promo Engine): Establish strict discount types (Percentage vs Flat Rupiah) and scope (Global vs Per-Item vs Category).
- [x] Core Engine (Finance Sync): Fix underlying query bug so Total Payment Method Nominal vs Output Sales sync exactly 100% without duplicates.
- [x] Ledger Integration: Hook daily POS checkout logic to exact double-entry `Ledger` (Debit Cash/Bank, Credit Sales/Tax Revenue).
- [x] Backoffice Reports: Update Income Statement, Cashflow, and Balance sheet to parse purely from the Ledger. Add PDF/CSV Export buttons for these.
- [x] Advanced Finance (AP): Accounts Payable UI module (Hutang Supplier) to track and pay PO debt.
- [x] Advanced Finance (Withdawals): UI Cash Withdrawals (Dividends/Prive, Non-Barista Payroll, manual OPEX) linking directly to Ledger.
- [x] HR Polish: Employee Allowances (Tunjangan). Export Payslip dynamically to visually-pleasing Image/PDF format.

**7.4 Advanced Supply Chain & Stock Ledger**
- [x] Purchase Orders: Support Partial Receiving (Surat Jalan/Receive partial).
- [x] PO Accounting: Recalculate *Moving Average Cost* EXACTLY at the moment partial physical goods arrive, NOT when PO is created.
- [x] PO Auto-Journal: Auto-generate Ledger entries on PO Receipt (Debit Inventory Asset, Credit AP Hutang / Cash).
- [x] Stock Engine: Re-wire Opname & Transfer to log into new `StockMovementLedger`. Map Opname loss strictly to an automated `Waste Expense` Ledger entry.

**7.5 POS V2 & Hybrid Mobile Tools**
- [x] UI/UX Routing: Establish "Dual Flow". Allow POS-integrated view inside the Tablet, vs Standalone App view route for Mobile Users.
- [x] POS V2: Smart Modal (Select Variants/Modifiers/Promos upon product click). Refactor ModifierModal to dynamically fetch DB Modifiers and ModifierOptions.
- [x] POS V2: Dynamic Checkout (Support Ojol-specific gojekPrice/grabPrice based on selected order type).
- [x] POS V2: Print Settings configuration (Logo, Header, Footer) customizable inside POS.
- [x] POS V2: Refund & Void transaction logging (Requires "Alasan Batal" string, rolls back stock, dedicated backoffice report).
- [x] POS V2: Enforce 100% Cashless & Pay-at-order restrictions (Strip legacy cash handling/open-tabs elements to fit leaner Barista/Cashier flow).
- [x] POS V2: Digital Shift Module. Opens/Closes shift mapping to Location. Auto-recaps QRIS, EDC, and OTA so handing over shifts skips physical counting.
- [x] Hybrid Tools: Fast Opname. Show "Expected Stock" column + `<Sesuai>` quick-match button. Inputting discrepancy auto-files as Waste.
- [x] Hybrid Tools: Batch Production. Add multiplier input (e.g. "Brew Sirup x5" cuts ingredient stock x5 instantly).
- [x] Hybrid Tools: Smart Transfer. Auto-detect requesting branch from current POS. "1-Click order items under buffer".

## Phase 8: Ecosystem Integration (Membership)
- [ ] Setup membership architecture based on external source code.
- [ ] POS QR Scanner integration for membership IDs.

## Phase 9: Hardware Deployment & Capacitor Build
- [ ] CI/CD Github Actions setup for Hostinger VPS.
- [ ] Capacitor Android Build process.
- [ ] Testing: Offline mode transaction caching.
- [ ] UAT (User Acceptance Testing) at the Cafe.
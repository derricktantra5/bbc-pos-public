# DEVELOPMENT MASTER CHECKLIST & PHASES
// AI INSTRUCTION: When starting a prompt, read this file to understand the current progress. Check off [x] when a sub-task is verified and working.

## Phase 1: Foundation & Database Setup
- [x] Initialize Next.js App Router project with Tailwind CSS.
- [x] Setup Prisma ORM and MySQL connection.
- [x] Apply `database_schema_rules.md` to `schema.prisma` and run migration.
- [x] Create Database Seeders (Dummy Location, Products, Ingredients, Admin User).
- [x] Setup basic Layouts: 1 for Backoffice (Sidebar), 1 for POS (No Sidebar).
- [x] Integrate static brand assets (Logos, Mascots, Textures) into UI layouts.
- [x] Standardize UI icons using `lucide-react` according to the new Component Standards.

## Phase 2: Master Data Management (Backoffice)
- [x] CRUD Kategori & Product (Include Ojol markup field).
- [x] CRUD InventoryItem (Raw & Semi-Finished) and configure Base Units.
- [x] Recipe Builder UI: Form to link Product to multiple InventoryItems with quantities.
- [x] CRUD Karyawan (Employee setup & Base Salary).
- [x] CRUD Member.

## Phase 3: Inventory Engine (Supply Chain)
- [x] Backend logic: Moving Average Cost calculation on new PO entry.
- [x] UI Backoffice: Generate Purchase Order (PO).
- [x] UI Mobile Karyawan: Fitur "Batch Production" (Buat Foam).
- [x] UI Mobile Karyawan: Fitur Stock Opname harian (Fisik vs Sistem).
- [x] UI Mobile Karyawan: Request Stock Transfer (Gudang <-> Cafe).
- [x] Integration: Fonnte WhatsApp alert triggered when Stock < Buffer_limit.

## Phase 4: HR, Attendance, & Kasbon
- [ ] UI Mobile Karyawan: Clock-In/Out page requesting HTML5 Geolocation & Camera (Selfie).
- [ ] UI Backoffice: Review absensi harian (Map link & Foto).
- [ ] UI Backoffice: Modul Kasbon (Input hutang karyawan).
- [ ] Backend logic: Payroll Generator (Hitung denda telat + potong kasbon otomatis).
- [ ] UI Backoffice: Cetak Slip Gaji PDF.

## Phase 5: Smart POS Engine (Device 2 / Tablet)
- [ ] UI POS: Product Grid (Kiri), Cart (Kanan), Category Tabs (Atas).
- [ ] Integrasi POS: Memasukkan UI Device 1 (Absensi, Transfer Stok, Opname) ke dalam menu drawer POS.
- [ ] POS Logic: Cart state management (Tambah/kurang qty, Modifier options).
- [ ] POS Logic: Smart Loyalty. Modal untuk input No.HP Member -> Hitung Cup otomatis -> Apply Diskon 25%/50%/100%.
- [ ] POS Logic: Payment Modal (Pilihan Cash, EDC, Grab/Gojek).
- [ ] POS Logic: Checkout Trigger -> Potong stok di background -> Simpan transaksi.
- [ ] Cetak Setruk: Konfigurasi print struk via ESC/POS Bluetooth Printer (Capacitor plugin).
- [ ] UI POS: Laporan Akhir Shift (Rekonsiliasi total Ojol vs Cash).

## Phase 6: Finance, Opex, & Reporting (Backoffice)
- [ ] UI Backoffice: Opex Tracker (Input pengeluaran ke 4 Ledger: HR, MKT, OPS, ASSET).
- [ ] Laporan: Income Statement (Laba/Rugi Real-time).
- [ ] Laporan: Cashflow Statement.
- [ ] Laporan: Laporan Penjualan (Berdasarkan Item, Kategori, Metode Pembayaran).

## Phase 7: Deployment & Capacitor Build
- [ ] CI/CD Github Actions setup for Hostinger VPS.
- [ ] Capacitor Android Build process (`npx cap sync android`).
- [ ] Testing: Offline mode transaction caching (Local Storage -> Sync when online).
- [ ] UAT (User Acceptance Testing) at the Cafe.
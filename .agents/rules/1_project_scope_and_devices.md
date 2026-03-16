---
description: Project Scope, POS vs Backoffice specific device layout definitions
---
# PROJECT SCOPE & DEVICE ARCHITECTURE
**Project Name:** BBC Integrated Ecosystem (Micro-ERP)
**Core Tech:** Next.js 14+ (App Router), Prisma ORM, MySQL 8.0, TailwindCSS, Capacitor (for Android POS).

## 1. DEVICE TARGETS & USER ROLES
Sistem ini diakses melalui 3 antarmuka (device) yang berbeda namun menggunakan satu backend (database) yang sama.

### Device 1: HP Karyawan (Mobile Web / PWA)
- **Target User:** Barista, Staff Gudang.
- **UI Constraint:** Mobile-first design, layout vertikal, touch-friendly.
- **Fitur Spesifik:**
  1. **Absensi:** Clock-in/out wajib menggunakan Selfie (Kamera) dan GPS (Geotagging).
  2. **Inventory Management:**
     - Melihat total stok barang di lokasi mereka (Cafe/Gudang).
     - Melakukan **Stock Opname** (Input stok fisik vs sistem).
     - Mengajukan dan Menerima **Stock Transfer** (Contoh: Cafe minta stok ke Gudang, atau Gudang kirim ke Cafe).
  3. **Batch Production:** Mencatat pembuatan barang setengah jadi (contoh: Pembuatan 1 Liter Foam yang memotong stok susu/gula).

### Device 2: POS (Tablet Android via Capacitor)
- **Target User:** Kasir Cafe (Barista merangkap Kasir - Lean Operation).
- **Payment Strategy:** 100% Cashless (Pay-at-order). Tidak ada laci uang tunai, transaksi hanya EDC, QRIS, dan OTA (Gojek/Grab).
- **UI Constraint:** Tablet Landscape, responsif, cart di sisi kanan, product grid di kiri.
- **Fitur Spesifik:**
  1. **Core POS:** Transaksi penjualan, manajemen Cart, Modifier/Variant (Es, Gula, Susu), Diskon, Pajak.
  2. **Smart Ojol (Grab/Gojek):** Menerima input "Harga Kotor" (Gross Price) aplikasi, namun sistem mencatat *markup* otomatis untuk rekonsiliasi.
  3. **Smart Loyalty:** Scan QR Member -> Otomatis hitung Cup -> Terapkan diskon bertingkat (Cup 3: 25%, Cup 7: 50%, Cup 10: Gratis).
  4. **Laporan Harian (Shift):** Digital Shift Module. Cetak laporan shift kasir (Total EDC, QRIS, OTA) tanpa hitung uang fisik. Otomatis terpetakan ke lokasi.
  5. **Integrasi Device 1:** SELURUH fitur di "Device 1" (Absensi, Stock Opname, Stock Transfer) HARUS ADA dan bisa diakses dari aplikasi POS ini melalui tab/menu khusus.

### Device 3: Backoffice Dashboard (Web Desktop)
- **Target User:** Owner, Manager, Admin/Finance.
- **UI Constraint:** Desktop-first, Sidebar navigation, Data Tables kompleks, Grafik/Chart.
- **Fitur Spesifik:**
  1. **Master Data:** Kelola Kategori, Produk (termasuk setting *markup* Ojol), Ingredient, Recipe (BOM), Karyawan, Member.
  2. **Finance & Accounting:**
     - **Opex Tracker:** Input pengeluaran dibagi ke 4 Ledger (Operational, Marketing, HR, Asset).
     - **Kasbon:** Manajemen hutang karyawan.
     - **3 Statements:** Real-time Income Statement (P&L), Cashflow, Balance Sheet.
  3. **Supply Chain:** Moving Average Costing, Auto Purchase Order (PO) berdasarkan batas Buffer Limit per lokasi, Integrasi Fonnte WA.
  4. **HR/Payroll:** Auto-generate slip gaji bulanan = (Gaji Pokok + Bonus - Denda Telat - Potongan Kasbon).
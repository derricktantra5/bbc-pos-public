# BBC POS — Agent / Bot API Reference

> **Base URL (production):** `https://pos.bigbrewcoffee.id`
> **Branch:** `polish` | **Stack:** Next.js 14 App Router + Prisma + MySQL

---

## 1. Authentication

Semua `/api/*` routes dilindungi NextAuth. Bot internal (WA) bypass auth dengan service token:

```
Authorization: Bearer <WA_SERVICE_TOKEN>
```

Token di-set di VPS `/var/www/bbc-pos/.env` sebagai `WA_SERVICE_TOKEN`.
Routes `GET /api/auth/*` selalu public (tidak perlu token).

**POS PIN (Barista):** Global PIN 6-digit disimpan di `StoreSetting.posPin`. Login via `/login` dengan PIN pad — tidak terkait employee manapun. Session role = `BARISTA`.

**Route access per role:**
- `OWNER` / `MANAGER` / `FINANCE` — akses backoffice `/`
- `BARISTA` — hanya `/pos/*` dan `/mobile/*`

---

## 2. Konsep Penting: Sistem Satuan Tiga Field

Setiap bahan baku punya **tiga field satuan** yang berbeda fungsinya:

| Field DB | Artinya | Nilai yang mungkin | Contoh |
|---|---|---|---|
| `unit` | **Unit resep** — satuan terkecil di resep & COGS | `gram`, `pcs`, `shot`, `serving` | `gram` |
| `purchase_unit` | **Unit beli** — satuan fisik untuk PO, opname, stok | `BOTTLE`, `KG`, `GALON`, `BOX`, `BAG`, `PACK`, `POUCH`, `CAN`, `KARUNG`, `NULL` | `BOTTLE` |
| `units_per_pkg` | **Konversi** — berapa unit resep dalam 1 unit beli | angka | `750` |

> **1 ml = 1 gram** — sistem menyederhanakan semua cairan ke gram. Monin 700 ml → 700 gram. Tidak ada `ml` di DB.

**Cara baca data inventory:**

```
average_cost          = Rp per gram (atau Rp per pcs)
average_cost × units_per_pkg = Rp per unit beli (harga paket)
stocks.quantity       = stok dalam unit beli (BOTTLE, KG, GALON, dll)
```

**Contoh — Torani Irish Cream:**
| Field | Nilai | Artinya |
|---|---|---|
| `unit` | `gram` | resep pakai gram |
| `purchase_unit` | `BOTTLE` | beli per botol |
| `units_per_pkg` | `750` | 750 gram per BOTTLE |
| `average_cost` | `180.56` | Rp 180,56 per gram |
| `average_cost × units_per_pkg` | `135.420` | **Rp 135.420 per BOTTLE** |
| `stocks.quantity` | `3` | **3 BOTTLE** tersisa di gudang |

**Contoh — Air Cleo:**
| Field | Nilai | Artinya |
|---|---|---|
| `unit` | `gram` | resep pakai gram |
| `purchase_unit` | `GALON` | beli per galon |
| `units_per_pkg` | `19000` | 19.000 gram per GALON |
| `average_cost` | `1.105` | Rp 1,11 per gram |
| `average_cost × units_per_pkg` | `20.995` | **≈ Rp 21.000 per GALON** |

**Contoh — Cup Plastik (tanpa purchase_unit):**
| Field | Nilai | Artinya |
|---|---|---|
| `unit` | `pcs` | unit resep = pcs |
| `purchase_unit` | `NULL` | tidak ada konversi, beli satuan |
| `units_per_pkg` | `1` | 1 pcs per pcs |
| `average_cost` | `800` | Rp 800 per pcs |

---

## 3. Tabel Database Utama

### `inventory_items` — Bahan Baku
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | string (cuid) | Primary key |
| `name` | string | Nama bahan |
| `type` | string | `INGREDIENT`, `SEMI_FINISHED`, `SUPPLY`, `PASTRY`, `IQOS` |
| `unit` | string | Unit resep: `gram`, `pcs`, `shot`, `serving` |
| `purchase_unit` | string? | Unit beli fisik: `BOTTLE`, `KG`, `GALON`, `BAG`, `BOX`, `PACK`, `POUCH`, `CAN`, `KARUNG`, `KARTON`, `PCS` — NULL jika sama dengan unit |
| `average_cost` | float | Harga per **unit resep** (Rp/gram atau Rp/pcs) |
| `units_per_pkg` | float | Berapa unit resep dalam 1 unit beli (konversi) |
| `min_stock` | float | Batas minimum alert (dalam unit beli) |
| `default_source` | string | `INTERNAL` (SEMI_FINISHED) atau `EXTERNAL` (beli dari supplier) |
| `delivery_target` | string | `CAFE` atau `WAREHOUSE` — tujuan default PO item ini |
| `supplier_id` | string? | FK ke `suppliers` |
| `deleted_at` | datetime? | Soft delete — item aktif jika NULL |

### `stocks` — Stok Per Lokasi
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | string | Primary key |
| `inventory_item_id` | string | FK ke `inventory_items` |
| `location_id` | string | FK ke `locations` |
| `quantity` | float | Stok dalam **unit beli** (`purchase_unit`). Jika `purchase_unit` NULL → dalam `unit` |
| `buffer_limit` | float | Batas minimum stok per lokasi ini |

### `locations` — Lokasi Gudang / Cafe
| Kolom | Keterangan |
|---|---|
| `id` | Primary key |
| `name` | "BBC Cafe" atau "BBC Warehouse (Five Grams)" |
| `type` | `CAFE` atau `WAREHOUSE` |

### `suppliers`
| Kolom | Keterangan |
|---|---|
| `id` | Primary key |
| `name` | Nama supplier |
| `contact` | No HP/WA supplier |

### `purchase_orders`
| Kolom | Keterangan |
|---|---|
| `id` | Primary key |
| `supplier_id` | FK supplier |
| `location_id` | Tujuan pengiriman (`CAFE` atau `WAREHOUSE`) |
| `status` | `PENDING` → `PARTIAL_RECEIVED` → `COMPLETED` |
| `is_prepaid` | bool | true = sudah bayar di muka (Brookfarm subscription, dll) |
| `total_amount` | Total nilai PO |
| `source` | Optional tag asal PO — `"replenishment"` jika dibuat dari halaman Replenishment, NULL jika manual |
| `created_at` | Tanggal PO dibuat |

### `purchase_order_items`
| Kolom | Keterangan |
|---|---|
| `purchase_order_id` | FK ke PO |
| `inventory_item_id` | FK ke bahan baku |
| `quantity_ordered` | Qty dalam **unit beli** (`purchase_unit`) |
| `unit_price` | Harga per **unit beli** = `average_cost × units_per_pkg` |
| `quantity_received` | Sudah diterima |
| `subtotal` | `quantity_ordered × unit_price` |

### `expenses` — Pengeluaran Operasional
| Kolom | Keterangan |
|---|---|
| `date` | Tanggal pengeluaran |
| `ledger_group` | `OPERATIONAL`, `MARKETING`, `HR`, `ASSET` |
| `account_name` | Nama kategori (bebas teks) |
| `amount` | Nominal Rp |
| `description` | Keterangan |
| `coa_id` | Auto-assigned ke COA |

### `chart_of_accounts` (COA)
| Kode | Nama | Group |
|---|---|---|
| CASH-01 | Bank BCA | CASH |
| CASH-02 | Bank Mandiri | CASH |
| AS-01 | Persediaan Bahan Baku | ASSET |
| AS-02 | Peralatan Kafe | ASSET |
| AS-03 | IQOS | ASSET |
| AS-04 | Furniture & Fixtures | ASSET |
| COGS-01 | Cost of Goods Sold | COGS |
| REV-01 | Pendapatan Penjualan | REVENUE |
| DISC-01 | Sales Discount | REVENUE_CONTRA |
| OP-01..OP-16 | Biaya Operasional | OPERATIONAL |
| MK-01..MK-05 | Biaya Marketing | MARKETING |
| HR-01..HR-06 | Biaya SDM | HR |
| EQ-01 | Owner Equity | EQUITY |
| LI-01 | Accounts Payable | LIABILITY |

---

## 4. API Endpoints

### Members

#### `GET /api/members/search?q=<query>`
Cari member by nama atau nomor HP. Mendukung partial match.

**Query params:** `q` atau `phone` (keduanya diterima)

**Behavior:**
- Query kosong → return top 7 by stamps desc (most stamps first) — data live dari `bigbrewcoffee_members`
- Query isi → filter by `phone contains` OR `name contains`, max 7 results
- **Data stamps selalu real-time** — diambil langsung dari DB `bigbrewcoffee_members`, bukan cache lokal
- **Selalu return array** — tidak pernah return single object atau 404
- Return `[]` jika tidak ada hasil

**Response:**
```json
[
  { "id": "clxxx", "name": "Budi Santoso", "phone": "628123456789", "cupCount": 7, "walletBalance": 50000 },
  { "id": "clyyy", "name": "Siti Rahayu",  "phone": "628987654321", "cupCount": 3, "walletBalance": 0 }
]
```

> **Penting:** Nomor HP di DB disimpan format `62XXXXXXXXXX`. Jika input dari QR/user dalam format `08XXXXXXXXXX`, normalisasi dulu: `"0" + rest → "62" + rest`.

#### `GET /api/members/membership?phone=<phone>`
Ambil unclaimed rewards member secara real-time dari `bigbrewcoffee_members`.

**Response:**
```json
{ "unclaimed": [{ "type": "TWENTY_FIVE", "stamp": 3, "label": "25% Off (3 stamps)" }], "total": 1 }
```

#### `POST /api/members/membership`
Tambah stamp ke member setelah transaksi. Langsung update `bigbrewcoffee_members` — tidak perlu sync manual.

**Body:**
```json
{ "phone": "628123456789", "drinks": 2 }
```

> Auto-claim reward jika milestone tercapai (stamp 3=25%, 7=50%, 10=free). Satu siklus per 10 stamp.

---

### Inventory & Bahan Baku

#### `GET /api/inventory`
List semua bahan baku beserta stok semua lokasi.

**Response:**
```json
[
  {
    "id": "clxxx",
    "name": "Torani - Irish Cream",
    "type": "INGREDIENT",
    "unit": "gram",
    "purchaseUnit": "BOTTLE",
    "averageCost": 180.56,
    "unitsPerPkg": 750,
    "minStock": 2,
    "defaultSource": "EXTERNAL",
    "deliveryTarget": "WAREHOUSE",
    "supplier": { "id": "...", "name": "Supplier ABC" },
    "stocks": [
      { "quantity": 3, "bufferLimit": 2, "location": { "name": "BBC Cafe", "type": "CAFE" } },
      { "quantity": 10, "bufferLimit": 0, "location": { "name": "BBC Warehouse", "type": "WAREHOUSE" } }
    ]
  }
]
```

> - `stocks[].quantity` = stok dalam **BOTTLE** (purchase_unit)
> - Harga per BOTTLE = `averageCost × unitsPerPkg` = 180.56 × 750 = **Rp 135.420**
> - Resep memakai satuan gram: "15 gram Torani" = deduct 15/750 = 0.02 BOTTLE dari stok

#### `GET /api/inventory/low-stock`
List bahan yang stok cafe-nya di bawah `bufferLimit` (strict `<`, bukan `<=`).

#### `GET /api/inventory/replenishment?cafeId=<id>&warehouseId=<id>`
Unified replenishment view — semua item under-buffer di cafe, split ke: bisa di-cover dari gudang vs perlu PO baru.

**Response:**
```json
{
  "cafeLocation": { "id": "...", "name": "BBC Cafe" },
  "warehouseLocation": { "id": "...", "name": "BBC Warehouse" },
  "cafeItems": [
    {
      "inventoryItemId": "clxxx",
      "name": "Torani Irish Cream",
      "purchaseUnit": "BOTTLE",
      "cafeQty": 1,
      "cafeBuffer": 3,
      "shortage": 2,
      "warehouseQty": 5,
      "warehouseBuffer": 2,
      "availableFromWarehouse": 2,
      "needFromPO": 0,
      "supplierId": "clyyy",
      "supplierName": "Heizl Indonesia",
      "unitPrice": 135420
    }
  ],
  "warehouseShortages": [
    {
      "inventoryItemId": "clzzz",
      "name": "Arabica Aceh",
      "purchaseUnit": "KG",
      "warehouseQty": 1,
      "warehouseBuffer": 5,
      "shortage": 4,
      "supplierId": "claaa",
      "supplierName": "Coffee Supplier",
      "unitPrice": 185000
    }
  ]
}
```
> - `availableFromWarehouse` = berapa dari shortage bisa diambil dari gudang
> - `needFromPO` = sisa shortage yang harus di-PO (**sudah dikurangi qty pending PO & in-transit transfer**)
> - `alreadyInPO` = qty yang sudah ada di PO PENDING/PARTIAL_RECEIVED
> - `inTransitQty` = qty yang sedang dalam transfer IN_TRANSIT
> - `unitPrice` = `averageCost × unitsPerPkg` (harga per unit beli)
> - `warehouseShortages` = item gudang yang juga under buffer — perlu reorder (juga sudah exclude pending PO)

#### `GET /api/inventory/last-po-cost?itemId=<id>`
Harga unit price dari PO terakhir item tersebut (dalam unit beli).

---

### Purchase Orders

#### `GET /api/purchase-orders`
List semua PO dengan items dan supplier.

#### `POST /api/purchase-orders`
Buat PO baru.

**Body:**
```json
{
  "supplierId": "clxxx",
  "locationId": "clyyy",
  "source": "replenishment",
  "items": [
    {
      "inventoryItemId": "clzzz",
      "quantity": 10,
      "unitPrice": 330000
    }
  ]
}
```
> - `supplierId` — **opsional (boleh null)**. Jika item tidak punya supplier (beli manual/Shopee), kirim `null` atau omit field ini.
> - `locationId` — **wajib**. ID gudang atau cafe tujuan pengiriman.
> - `source` — opsional tag. Kirim `"replenishment"` jika PO dibuat dari flow replenishment, supaya muncul badge di PO list.
> - `quantity` = jumlah **unit beli** (`purchaseUnit`). Contoh: `10` BAG, bukan 10.000 gram.
> - `unitPrice` = harga per **unit beli** = `averageCost × unitsPerPkg`. Contoh: Rp 330/gram × 1000 gram/BAG = **Rp 330.000/BAG**.

**⚠️ Kesalahan umum — unit PO:**
```
❌ SALAH: quantity=10000, unitPrice=330  ← ini gram dan Rp/gram
✅ BENAR: quantity=10,   unitPrice=330000 ← ini BAG dan Rp/BAG

Total sama (Rp 3.300.000) tapi yang salah akan menambah 10.000 BAG ke stok
setelah receive, bukan 10 BAG!
```

#### `POST /api/purchase-orders/:id/receive`
Terima barang dari PO. **Ini yang trigger update `averageCost` (Moving Average Cost) otomatis.**
Mengirim WA notification setelah berhasil.

**Body:**
```json
{
  "isCredit": false,
  "invoiceNumber": "SJ-001",
  "photoUrl": "data:image/jpeg;base64,...",
  "items": [
    { "poItemId": "clxxx", "quantityReceived": 3 }
  ]
}
```
> - `quantityReceived` = dalam unit beli. Sistem otomatis konversi ke gram untuk update `average_cost`.
> - `invoiceNumber` = nomor surat jalan (opsional)
> - `photoUrl` = foto surat jalan base64 JPEG (opsional, stored di `po_receipts.photo_url` MEDIUMTEXT)
> - Response: `{ success: true, receiptId: "..." }`

#### `POST /api/purchase-orders/:id/receive/undo`
Undo terima barang — revert stok, ledger, journal, receipt.

**Body:**
```json
{ "receiptId": "receipt-uuid" }
```

#### `GET /api/purchase-orders/:id`
Detail satu PO.

#### `PATCH /api/purchase-orders`
Update PO fields (id required in body).

**Body:**
```json
{ "id": "po-uuid", "supplierId": "...", "totalAmount": 1000000, "status": "PENDING", "isPrepaid": true, "locationId": "..." }
```

---

### Expenses (Pengeluaran)

#### `GET /api/finance/opex`
List semua pengeluaran.

#### `POST /api/finance/opex`
Catat pengeluaran baru. Auto-create COA jika belum ada.

**Body:**
```json
{
  "date": "2026-04-01",
  "ledgerGroup": "OPERATIONAL",
  "accountName": "Listrik",
  "amount": 1500000,
  "description": "Tagihan listrik April"
}
```
> `ledgerGroup` harus salah satu: `"OPERATIONAL"`, `"MARKETING"`, `"HR"`, `"ASSET"`

---

### Suppliers

#### `GET /api/suppliers`
```json
[{ "id": "clxxx", "name": "Heizl Indonesia", "contact": "08xxx" }]
```

#### `POST /api/suppliers`
```json
{ "name": "Nama Supplier", "contact": "08xxx" }
```

---

### Locations

#### `GET /api/locations`
```json
[
  { "id": "clxxx", "name": "BBC Cafe", "type": "CAFE" },
  { "id": "clyyy", "name": "BBC Warehouse (Five Grams)", "type": "WAREHOUSE" }
]
```

---

### Stock Transfer (Gudang → Cafe)

#### `POST /api/inventory/transfers`
**Body:**
```json
{
  "fromLocationId": "warehouse-id",
  "toLocationId": "cafe-id",
  "items": [
    { "inventoryItemId": "clxxx", "quantity": 5 }
  ]
}
```
> - `quantity` = dalam unit beli (`purchase_unit`). Contoh: `5` BOTTLE, bukan 5000 gram.
> - **Minimal 1** — tidak boleh kirim qty < 1. Selalu integer atau desimal ≥ 1.

**Response (201):**
```json
{
  "transfer": { "id": "...", "items": [...] },
  "shortfalls": [
    { "name": "Sedotan Kecil", "requested": 2, "available": 0, "shortage": 2 }
  ]
}
```

**Behavior jika stok gudang tidak mencukupi:**
- Item yang stoknya ada (full/partial): tetap ditransfer, `TRANSFER_OUT` dicatat di `stock_ledger`.
- Item kurang: masuk `shortfalls[]` dan notifikasi WA dikirim.
- **PO TIDAK otomatis dibuat** — PO dibuat manual dari halaman Replenishment (`/inventory/replenishment`).
- Transfer tetap berhasil (tidak throw error).

#### `PUT /api/inventory/transfers/:id`
Mark transfer as RECEIVED — increments destination stock, creates `TRANSFER_IN` ledger.

#### `POST /api/inventory/transfers/:id/undo`
Undo received transfer — reverts destination stock, sets status back to `IN_TRANSIT`.

---

### Moka POS Sync

#### `POST /api/moka/sync-sales`
Sync penjualan Moka ke BBC POS. Potong stok berdasarkan resep + buat journal revenue/COGS.

**Body:**
```json
{ "startDate": "2026-04-06", "endDate": "2026-04-06" }
```

**Behavior:**
- Duplicate check: jika `moka-sync-{date}` sudah ada di `stock_ledger`, return 409
- Fetch dari Moka API: item sales summary + detailed transactions (per-checkout + modifiers)
- Match product name (case-insensitive) → deduct ingredients per recipe
- Match modifier options (case-insensitive) → deduct linked inventory items
- `SUPPLY` type items di-skip (tidak dipotong stok)
- Journal: Dr. Cash (net sales) / Cr. Revenue + Dr. COGS / Cr. Inventory

**Auto-sync on Opname:**
Saat barista submit opname (`POST /api/inventory/opname`), sistem otomatis sync Moka untuk semua tanggal yang belum ter-sync (dari awal sampai hari ini). Ini memastikan `systemQty` di opname sudah akurat sebelum dibandingkan dengan `physicalQty`.

---

### Modifiers

**Modifier groups & options dengan inventory link:**

| Modifier | Option | Price Delta | Inventory Item | Qty (base unit) |
|----------|--------|-------------|---------------|-----------------|
| BEANS | ARABICA | +Rp 2,000 | Arabica L Roaster | 8 gram |
| BEANS (Latte & Cappucino) | ARABICA | +Rp 0 | — | — |
| BEANS (Latte & Cappucino) | HOUSE BLEND | +Rp 0 | — | — |
| ESPRESSO | EXTRA SHOT | +Rp 5,000 | Midnight Express HB | 8 gram |
| FOAM | FOAM | +Rp 5,000 | Sea Salt Foam | 30 gram |
| MILK | OAT MILK | +Rp 5,000 | Alternative Oat Milk | 120 gram |
| KONJAC | KONJAC | +Rp 5,000 | Konjac Jelly | 1 pcs |
| ICE LEVEL | LESS ICE / EXTRA ICE / SERVED SEPARATELY | 0/0/+1,000 | — | — |
| SUGAR LEVEL | LESS/EXTRA/NO/SERVED SEPARATELY | 0/0/0/+500 | — | — |
| SERVING | HOT / ICE | +Rp 0 | — | — |
| HOT TEA | Green Tea Lemon / Earl Grey / Mixed Berry | +Rp 0 | — | — |

> Saat Moka sync, modifier options yang punya `inventoryItemId` akan potong stok tambahan di atas resep dasar.

---

### Absensi (Attendance)

#### `GET /api/attendance?from=2026-04-01&to=2026-04-30`
List absensi periode tertentu, include `employee`.

#### `POST /api/attendance`
**Body:**
```json
{
  "employeeId": "clxxx",
  "type": "CLOCK_IN",
  "shiftType": "Pagi Weekday",
  "latitude": 3.0945,
  "longitude": 101.5845,
  "photoUrl": "https://...",
  "isLate": false,
  "lateMinutes": 0,
  "latePenalty": 0
}
```

**Schema `attendances`:**
| Kolom | Tipe | Keterangan |
|---|---|---|
| `employee_id` | string | FK ke employees |
| `type` | string | `CLOCK_IN` atau `CLOCK_OUT` |
| `shift_type` | string? | Nama shift (harus exact match dengan ShiftTemplate.name) |
| `shift_template_id` | string? | FK ke shift_templates — di-resolve otomatis dari `shift_type` name match |
| `timestamp` | datetime | Waktu clock in/out (default now) |
| `is_late` | bool | true jika lateMinutes > 0 |
| `late_minutes` | int | Menit telat setelah toleransi |
| `late_penalty` | float | Denda: ≥10min→10k, ≥30min→30k, ≥60min→50k |
| `hours_worked` | float? | NULL = full shift (8h), set = prorated (izin pulang cepat) |
| `custom_start_time` | string? | "19:00" — override jam masuk untuk hitung telat |
| `custom_end_time` | string? | "14:30" — override jam pulang untuk prorate gaji |
| `latitude` / `longitude` | float? | GPS selfie |
| `photo_url` | mediumtext? | Base64 foto selfie (max 16MB) |
| `is_out_of_range` | bool | GPS di luar radius cafe |

**Late calculation (Jakarta timezone-aware):**
- Barista's selected shift name → matched to ShiftTemplate → `startTime` used
- Late = `(clockIn - shiftStart) - toleranceMinutes`
- Penalty rules from `late_penalty_rules` table
- **Custom override:** owner bisa set `custom_start_time` → late dihitung dari jam custom
- **Early leave:** owner set `custom_end_time` → `hours_worked` = jam kerja → gaji prorated: `shiftRate/8 × hoursWorked`

**Tipe Shift & Jam:**
| Shift | Posisi | Hari | Jam |
|---|---|---|---|
| Pagi Weekday | FULLTIME | Senin–Sabtu | 08:30–16:45 |
| Pagi Weekend | FULLTIME | Minggu | 06:30–14:45 |
| Sore Weekday | FULLTIME | Senin–Sabtu | 16:30–00:30 |
| Sore Weekend | FULLTIME | Minggu | 14:30–22:30 |
| Long Shift Weekday | FULLTIME | Senin–Sabtu | 08:30–00:30 |
| Long Shift Weekend | FULLTIME | Minggu | 06:30–22:30 |
| Overtime | FULLTIME | Minggu saja | 16:30–01:00 |
| Middle | PARTTIME | Senin–Kamis | 10:30–18:30 |
| Pagi (PT) | PARTTIME | Semua | 09:30–17:30 |
| Sore (PT) | PARTTIME | Senin–Kamis | 16:30–00:30 |
| Malam (PT) | PARTTIME | Jumat–Minggu | 17:00–01:00 |

**Filter dropdown shift:**
- Fulltime: WEEKDAY = Sen-Sab, WEEKEND/SUNDAY = Minggu
- Part-time: WEEKDAY = **Sen-Kam** only, WEEKEND = **Jum-Min** only
- Pagi (PT): setiap hari (ALL)
- Barista's selection **selalu diprioritaskan** over ScheduledShift untuk template matching

---

### Laporan Keuangan

#### `GET /api/finance/income-statement?from=2026-03-01&to=2026-03-31`
Laba rugi periode tertentu.

#### `GET /api/finance/balance-sheet`
Neraca per hari ini.

#### `GET /api/finance/assets`
Aset tetap + nilai inventory on hand.

#### `GET /api/reports/sales?from=...&to=...`
Laporan penjualan.

---

## 5. WA Notifications

### Transfer — Stok Gudang Kurang
Trigger: `POST /api/inventory/transfers` dengan item kekurangan.
```
⚠️ STOK GUDANG KURANG
📍 Five Grams → The Loop BSD

Kekurangan (2 item):
1. Sedotan Kecil — kurang 2 PCS
2. Monin Hazelnut — kurang 1 BOTTLE

_Buat PO di halaman Replenishment._
```

### PO Receive — Barang Diterima
Trigger: `POST /api/purchase-orders/:id/receive` berhasil.
```
📦 BARANG DITERIMA
Supplier: DILLCO
- Dillco - Chocolate Java × 10 BAG
📄 Surat Jalan: SJ-001
🕐 6 Apr 2026
```

### Opname — Replenishment Summary
Trigger: `POST /api/inventory/opname` selesai.

Setelah opname, WA kirim summary lengkap (bukan per-item alert):
```
📋 HASIL STOCK OPNAME — The Loop BSD
Senin, 6 April 2026

🔴 STOK CAFE KURANG (12 item):
• Fructose: 0.25 BAG (buffer 1)
• Monin - Hazelnut: 0.5 BOTTLE (buffer 2)

📦 KIRIM DARI GUDANG (5 item):
• Fructose — 1 BAG (gudang: 3)

🛒 URGENT — BUAT PO (3 item):
• RICH - WTB — 5 BOX
• Torani Irish Cream — 2 BOTTLE (PO pending: 1)
```

> - Sudah exclude item yang ada di PO pending / transfer in-transit
> - Threshold: `Stock.bufferLimit` > fallback `InventoryItem.minStock`, strict `<`
> - Unit: selalu `purchaseUnit` (BOTTLE, KG) bukan `unit` (gram)

---

## 6. WA Send Infrastructure

BBC menggunakan **OpenClaw** sebagai primary WA sender untuk group broadcasts, dengan Fonnte sebagai fallback.

| Sender | Dipakai untuk | Account |
|---|---|---|
| OpenClaw (CLI) | Group alerts (no `target` param) | `+6285121201783` |
| Fonnte | Direct message ke nomor spesifik | Token di `.env` |

**Internal group ID:** `120363426483572218@g.us`

**OpenClaw command:**
```bash
openclaw message send --channel whatsapp --target GROUP_ID --message "TEXT" --json
```

**Environment var (VPS):**
```
OPENCLAW_WA_GROUP=120363426483572218@g.us
```

---

## 7. Cara Pakai di Bot WA

```javascript
const BASE  = "https://pos.bigbrewcoffee.id";
const TOKEN = process.env.WA_SERVICE_TOKEN;
const headers = {
  "Content-Type": "application/json",
  "Authorization": `Bearer ${TOKEN}`
};

// Ambil semua bahan baku
const items = await fetch(`${BASE}/api/inventory`, { headers }).then(r => r.json());

// Harga per unit beli (BOTTLE/KG/GALON):
const hargaPerUnitBeli = item.averageCost * item.unitsPerPkg;

// Stok fisik — sudah dalam unit beli:
const stokCafe = item.stocks.find(s => s.location.type === "CAFE")?.quantity ?? 0;
// contoh: stokCafe = 3 → artinya 3 BOTTLE

// Buat PO — quantity dalam unit beli, unitPrice = harga per unit beli:
// Contoh: Dillco Chocolate Java — BAG, unitsPerPkg=1000, averageCost=330 Rp/gram
// unitPrice = 330 × 1000 = 330.000 Rp/BAG | quantity = 10 BAG (BUKAN 10.000 gram)
await fetch(`${BASE}/api/purchase-orders`, {
  method: "POST",
  headers,
  body: JSON.stringify({
    supplierId: supplierId ?? null,  // null jika tidak ada supplier (Shopee, dll)
    locationId,
    source: "replenishment",         // opsional — tambahkan jika dari flow replenishment
    items: [{ inventoryItemId, quantity: 10, unitPrice: 330000 }]
  })
});

// Tambah stamp setelah transaksi member (langsung ke bigbrewcoffee_members):
await fetch(`${BASE}/api/members/membership`, {
  method: "POST",
  headers,
  body: JSON.stringify({ phone: "628123456789", drinks: 2 })
});
```

---

## 8. Mobile Barista Flow

**Tools tersedia di `/mobile/tools`:**
1. **Batch Production** (`/mobile/batch`) — produksi foam/syrup semi-finished, potong bahan otomatis
2. **Stock Opname** (`/mobile/opname`) — hitung fisik vs sistem (auto Moka sync sebelum proses)
3. **Clock In/Out** (`/mobile/attendance`) — absensi dengan selfie + GPS
4. **Terima Barang** (`/mobile/receive`) — terima PO supplier + transfer gudang (unified)

**Flow harian:**
1. Opname (tutup malam) → auto sync Moka → selisih tercatat → redirect ke riwayat opname
2. Replenishment (backoffice) → buat transfer / PO berdasarkan under-buffer
3. Transfer masuk → barista terima di `/mobile/receive` (orange GUDANG card)
4. PO dari supplier datang → barista terima di `/mobile/receive` (blue SUPPLIER card) + foto surat jalan
5. **Undo 10 detik** — setelah terima, muncul toast UNDO untuk revert jika salah pencet

**Unified Receive (`/mobile/receive`):**
- Menampilkan PO (PENDING/PARTIAL_RECEIVED) + Transfer (IN_TRANSIT) dalam satu list
- Warna biru = dari supplier (PO), warna orange = dari gudang (Transfer)
- PO: input qty per item + invoice number + foto → `POST /api/purchase-orders/:id/receive`
- Transfer: tombol "Tandai Diterima" → `PUT /api/inventory/transfers/:id`
- Filter transfer by barista's location (localStorage `bbc_pos_location_id`)

---

## 9. Error Handling

Semua endpoint return JSON:
```json
{ "error": "pesan error" }
```
dengan HTTP status 400/404/500.

Jika 401/307 redirect ke `/api/auth/signin` → token WA salah atau tidak ada.

---

## 9. Moka POS Integration

BBC menggunakan Moka POS sebagai kasir utama. BBC POS menarik data penjualan dari Moka untuk memotong stok bahan baku.

**Env vars (VPS):**
```
MOKA_ACCESS_TOKEN=<bearer token>
MOKA_BUSINESS_ID=1021952
MOKA_OUTLET_ID=1082757
```

**Real API base:** `https://api.mokapos.com` (bukan gobiz)
**Date format:** `DD/MM/YYYY` untuk item_sales, epoch untuk get_latest_transactions

**Endpoints yang dipakai:**
| Endpoint | Fungsi |
|---|---|
| `GET /v3/outlets/{id}/reports/item_sales?start=DD/MM/YYYY&end=DD/MM/YYYY` | Summary penjualan per item (aggregated) |
| `GET /v3/outlets/{id}/reports/get_latest_transactions?since={epoch}&until={epoch}&per_page=200` | Detail per transaksi + checkouts + modifiers |

#### `POST /api/moka/sync-sales`
Sync penjualan Moka → potong stok BBC POS berdasarkan resep.

**Body:**
```json
{ "startDate": "2026-04-03", "endDate": "2026-04-03" }
```

**Behavior:**
- Fetch detailed transactions dari Moka (per checkout + modifiers)
- Match `item_name` → BBC POS Product (case-insensitive)
- Potong stok berdasarkan resep produk (skip SUPPLY items)
- Modifiers dengan `inventoryItemId` juga dipotong
- Dedup: cek StockLedger `MOKA_SALE` + `referenceId=moka-sync-{date}` — tolak jika sudah sync
- Buat StockLedger entries tipe `MOKA_SALE`
- **Buat Journal Entry:** Debit CASH-01 (net), Credit REV-01 (gross), Debit DISC-01 (discount), Debit COGS-01 + Credit INV-01 (COGS)

**UI:** `/moka-sync` di backoffice — date picker + tombol Sync + hasil detail

---

## 10. Perubahan Item Type (3 Apr 2026)

Item berikut sudah dipindah ke **SUPPLY** (operational cost, tidak dipotong resep):
- Air Cleo, Cup Plastik, Cup Kertas, Es Batu

Item berikut sudah di-**soft delete** (diganti raw ingredients di resep):
- Arabica Espresso, Houseblend Espresso → diganti langsung coffee beans di resep (8g/shot)
- Black Tea Base, Green Tea Base → diganti raw tea di resep (1g/cup)
- Sour Base → diganti MXR Lime Fruit Puree (rasio 1/4)
- Fresh Milk Diamond → duplikat Brookfarm, dihapus
- Macchiato Foam, Espresso Shot, Liquid Sugar → dummy items, dihapus

**Foam items** (Irish, Kinako, Mango, Pistachio, Sea Salt Foam):
- Unit: `gram` (bukan serving)
- `baseOutputQuantity`: 30 (1 batch = 30g)
- Resep per drink: 30g foam
- Termasuk dalam opname (barista count gram di fridge)

---

## 11. Attendance Edit/Delete + Custom Override

#### `PATCH /api/attendance/:id`
Edit semua field attendance termasuk custom override.

**Body (semua opsional):**
```json
{
  "timestamp": "2026-04-03T18:50:00+07:00",
  "type": "CLOCK_IN",
  "shiftType": "Malam (PT)",
  "shiftTemplateId": "uuid-of-template",
  "isLate": true,
  "lateMinutes": 100,
  "latePenalty": 50000,
  "hoursWorked": 6.5,
  "customStartTime": "19:00",
  "customEndTime": "14:30"
}
```

**Custom Override (owner only):**
- `customStartTime`: override jam masuk → telat dihitung dari jam ini, bukan shift template. Contoh: izin masuk jam 19:00 → clock in 18:50 = tidak telat.
- `customEndTime`: override jam pulang → `hoursWorked` dihitung otomatis → gaji prorated: `shiftRate/8 × hoursWorked`.
- Custom times disimpan ke DB untuk tampilan badge tapi **tidak mengubah timestamp asli**.

#### `DELETE /api/attendance/:id`
Hapus record absensi.

**UI** (`/employees/attendance`):
- Kolom "Telat" menampilkan: badge hijau (tepat), merah (telat X mnt + denda), biru (early leave Xh/8h)
- Badge kuning "CUSTOM masuk 19:00" atau "CUSTOM pulang 14:30" jika ada override
- Edit modal: pilih shift template dari dropdown, set custom masuk/pulang, auto-calculate

---

## 12. Payroll System

### Payroll Preview (Live)
#### `GET /api/payroll/preview?periodStart=YYYY-MM-DD&periodEnd=YYYY-MM-DD`
Hitung estimasi gaji **semua** karyawan aktif tanpa membuat record. Read-only.

Response: array of preview per employee (shift count, gaji, makan, transport, bonus, telat, kasbon, nett, attendance details).

### Payroll Bulk Pay
#### `POST /api/payroll/bulk`
Bayar gaji beberapa karyawan sekaligus.
```json
{
  "periodStart": "2026-04-01",
  "periodEnd": "2026-04-30",
  "employeeIds": ["id1", "id2"],
  "customKasbonDeductions": { "id1": 100000 }
}
```
- Creates Payroll records + marks kasbons PAID
- Returns array of payroll records with employee data

### Payroll Calculation Formula
```
shiftEarnings = Σ(shiftRate × wageMultiplier × hoursFraction)
  - wageMultiplier: 1.0 (normal), 2.0 (long), 0.5 (half)
  - hoursFraction: hoursWorked/8 jika ada early leave, otherwise 1
mealAllowance = Σ(mealPerShift × mealMultiplier × hoursFraction)
transportAllowance = fixed monthly
revenueBonusAmount = grossSales × revenueBonusRate
  - HEADBAR: rate = 0.003 (1% × 30%)
  - FULLTIME: rate = 0.00233 (1% × 23.3%)
punctualityBonus = if totalLateDeduction === 0 → bonus amount, else 0
totalEarnings = shift + meal + transport + bonus + punctuality + tunjangan
netSalary = totalEarnings - latePenalties - kasbonDeduction
```

### UI (`/employees/payroll`)
- Auto-loads live preview semua karyawan saat page dibuka
- Navigasi bulan ◀ ▶
- Checkbox per karyawan (pilih semua / hapus pilihan)
- Expand detail absensi harian per karyawan (tabel: tanggal, hari, shift, rate, gaji, makan, telat, denda)
- "Bayar & Cetak Slip" → bulk pay + print semua slip gaji

---

## 13. Batch Production

#### `POST /api/inventory/batch-production`
Produksi semi-finished (foam) dari raw ingredients.

**UI** (`/mobile/batch`):
- Pilih beberapa foam sekaligus dengan batch count (×1, ×3, ×5...×75)
- Submit semua dalam 1 klik
- Tab "Riwayat" menampilkan history produksi + opname

**StockLedger entries:**
- `BATCH_INPUT` (negative) untuk setiap bahan baku yang dipotong
- `BATCH_OUTPUT` (positive) untuk output semi-finished yang dihasilkan

#### `GET /api/inventory/batch-history`
Summary riwayat batch production + opname per tanggal.

---

## 14. Opname

**Opname gains sekarang membuat journal entry** (Debit INV-01, Credit adjustment).
Sebelumnya hanya losses yang bikin journal.

**costAtTime** di StockLedger sekarang diisi `averageCost` (sebelumnya selalu 0).

#### `GET /api/inventory/opname-history`
Summary opname per tanggal.

#### `GET /api/inventory/opname-history?date=YYYY-MM-DD`
Detail opname per item untuk tanggal tertentu.

UI: `/inventory/opname-history` — kartu per tanggal, expand untuk detail, filter selisih.

---

## 15. Timezone — Jakarta (UTC+7)

Semua transaksi disimpan dalam **UTC** di MySQL. Semua query dan display menggunakan **Jakarta timezone (UTC+7)**.

**API routes yang sudah di-fix:**
- `/api/reports/sales` — YYYY-MM-DD → UTC+7 window
- `/api/finance/income-statement` — sama
- `/api/finance/cashflow` — sama
- `/api/attendance` POST — late calculation timezone-aware (+07:00)

**Frontend:** mengirim tanggal format `YYYY-MM-DD` (bukan ISO timestamp), API yang konversi.

**Contoh:** "2026-04-03" = `2026-04-02T17:00:00Z` sampai `2026-04-03T16:59:59Z`

---

## 16. Audit Fixes (3-4 Apr 2026)

| Fix | Keterangan |
|---|---|
| Moka sync: journal entries | Revenue + COGS + Discount + Inventory journals sekarang dibuat |
| Batch production: StockLedger | BATCH_INPUT + BATCH_OUTPUT entries sekarang dibuat |
| Opname gains: journal | Debit INV-01, Credit adjustment |
| Opname costAtTime | Sekarang diisi averageCost (bukan 0) |
| Checkout modifier COGS | avgCost sekarang disertakan untuk modifier deductions |
| PO receipt COA | Pakai INV-01 (bukan AS-01) |
| Void: modifier restoration | Modifier inventory stock sekarang dikembalikan saat void |
| Dashboard asset | Dihitung dari stock × avgCost × unitsPerPkg (bukan journal) |
| Revenue bonus rate | HEADBAR: 0.003 (1%×30%), FULLTIME: 0.00233 (1%×23.3%) |
| COA | CASH-01 = Bank BCA, CASH-02 = Bank Mandiri (bukan Kas) |

---

## 17. Field yang Sering Salah

| ❌ Salah | ✅ Benar |
|---|---|
| `unit` = unit pembelian (BOTTLE, KG) | `unit` = unit **resep** (`gram`, `pcs`) — beli pakai `purchaseUnit` |
| `averageCost` = harga per botol/kg | `averageCost` = harga per **gram** (atau per pcs) |
| Harga per unit beli = `averageCost` | Harga per unit beli = **`averageCost × unitsPerPkg`** |
| `stocks.quantity` = jumlah gram | `stocks.quantity` = jumlah **unit beli** (BOTTLE, GALON, KG, dst) |
| PO `quantity=10000, unitPrice=330` (gram & Rp/gram) | PO `quantity=10, unitPrice=330000` (**BAG & Rp/BAG**) |
| PO `unitPrice` diisi harga/gram | PO `unitPrice` = harga per **unit beli** = `averageCost × unitsPerPkg` |
| PO gagal karena tidak ada supplier | `supplierId` **boleh null** — item tanpa supplier tetap bisa di-PO |
| POST expense tanpa `ledgerGroup` | Wajib isi `ledgerGroup` |
| Transfer `quantity` dalam gram | Transfer `quantity` dalam **unit beli** |
| Transfer atau PO `quantity` < 1 | Qty minimum **1** — tidak ada transfer/PO setengah BOTTLE |
| Tambah stamp via HTTP ke bigbrewcoffee.id | Gunakan `POST /api/members/membership` — langsung update DB, tidak perlu sync manual |
| Transfer otomatis bikin PO | Transfer **hanya bikin transfer**, PO dibuat manual di Replenishment |
| Air Cleo / Es Batu / Cup dipotong resep | Sudah diubah ke SUPPLY — tidak termasuk COGS |
| Foam unit = serving | Foam unit = **gram** (30g per serving) |
| Espresso/tea base di resep | Sudah dihapus — raw ingredients langsung di resep (8g beans/shot, 1g tea/cup) |
| Sales report query pakai ISO timestamp | Frontend kirim **YYYY-MM-DD**, API konversi ke UTC+7 window |
| Revenue bonus = grossSales × 30% | Revenue bonus = grossSales × **0.003** (1% × 30%) |
| Late dihitung pakai UTC | Late sekarang **timezone-aware** (+07:00 Jakarta) |
| Shift dropdown tidak filter hari/posisi | Dropdown filter: FT=Mon-Sat, PT WEEKDAY=Mon-Thu, PT WEEKEND=Fri-Sun |
| Payroll generate satu per satu | Gunakan `/api/payroll/bulk` — bayar semua sekaligus |
| Batch production 1 foam per submit | Multi-foam: pilih beberapa foam + batch count, submit sekaligus |
| Sync Moka hari yang sama = duplikat | Saat ini masih duplikat — **hapus sync lama dulu** sebelum re-sync |
| isFulltime cek wageType | isFulltime sekarang cek **position saja** — PER_SHIFT bisa fulltime |

---

## 13. Update 6-7 Apr 2026

### Moka Sync
- **Auto-sync on opname**: saat barista submit SO, Moka sync jalan otomatis untuk semua tanggal belum ter-sync
- **Name aliases**: `Sandman` → `Tiramisu Latte`, `Twinings Tea` → `Hot Tea` (di sync + auto-sync)
- **Sync history page**: `/moka-sync` menampilkan riwayat per tanggal dengan revenue (REV-01), COGS (COGS-01), expandable detail per bahan
- **Re-sync**: hapus `stockLedger` + `journalEntry` lama, lalu POST ulang. Belum auto-upsert

### Recipes & COGS
- **Semua 46 produk** sekarang punya resep (0 tanpa COGS)
- **Pastry**: inventory items dibuat per pastry (Almond Croissant = Rp 23K, dll), recipe 1:1
- **IQOS/Terea**: recipe 1:1 ke inventory item (Stock), averageCost dari PO
- **Zozo**: Lychilla, Le Mango, Tiramispresso, Strawberry Lemonicano — semua punya resep
- **Inventory items baru**: Zozo Biru, Zozo Lemon (BOTTLE, 330ml)
- **Product renamed**: Sandman → Tiramisu Latte, Twinings Tea merged ke Hot Tea

### Modifiers (synced with Moka)
| Option | Inventory Item | Qty | Price |
|--------|---------------|-----|-------|
| BEANS > ARABICA | Arabica L Roaster | 8g | +Rp 2K |
| ESPRESSO > EXTRA SHOT | Midnight Express HB | 8g | +Rp 5K |
| FOAM > FOAM | Sea Salt Foam | 30g | +Rp 5K |
| MILK > OAT MILK | Alternative Oat Milk | 120g | +Rp 5K |
| KONJAC > KONJAC | Konjac Jelly | 1 pcs | +Rp 5K |

Non-linked: ICE LEVEL, SUGAR LEVEL, SERVING, HOT TEA, BEANS (Latte & Cappucino)

### Unified Mobile Receive (`/mobile/receive`)
- Menampilkan **PO (biru SUPPLIER)** + **Transfer (orange GUDANG)** dalam satu list
- PO di-filter by barista's cafe location — gudang POs tidak muncul
- Transfer: "Tandai Diterima" button → `PUT /api/inventory/transfers/{id}`
- **Undo 10 detik**: toast hitam muncul setelah terima, klik UNDO untuk revert
- Undo PO: `POST /api/purchase-orders/{id}/receive/undo` + body `{ receiptId }`
- Undo transfer: `POST /api/inventory/transfers/{id}/undo`

### Replenishment
- **Exclude pending PO**: item yang sudah ada di PO PENDING/PARTIAL tidak muncul di saran
- **Exclude in-transit transfer**: item yang sedang ditransfer dihitung sebagai "akan datang"
- **Badge**: di bawah nama item: `PO: X pending` (biru), `Transfer: X in transit` (orange)
- **Stok Gudang column**: ditambahkan di "Saran Pembelian PO" section

### Opname
- **Auto Moka sync**: sebelum proses opname, sync semua tanggal Moka yang belum ter-sync
- **Batched expense/journal**: 1 expense + 1 journal loss + 1 journal gain per sesi (bukan per item)
- **WA notification**: kirim replenishment summary (stok kurang + kirim dari gudang + urgent PO)
- **Kategori lengkap**: PASTRY (amber), IQOS (cyan), Zozo Biru/Lemon → OTHERS, Es Batu di-skip

### OPEX
- **Link to inventory**: opsional pilih item + qty + lokasi → stok bertambah saat catat expense
- StockLedger type: `OPEX_PURCHASE`

### PO Page (Backoffice)
- **Mobile responsive**: card view di HP, table di desktop
- **Receive button**: muncul di expanded detail + Actions column untuk PENDING & PARTIAL_RECEIVED
- **Photo surat jalan**: thumbnail di expanded detail + card view
- **Transfer In Transit section**: kotak orange di atas tabel PO

### Technical Fixes
- `force-dynamic` ditambahkan ke **39 GET API routes** (prevent stale cache)
- `Transaction.source` field: `BBC_POS` (default) atau `MOKA` — untuk future dedup
- Member phone normalization: `08xxx` → `62xxx` on creation
- Modifier COGS in checkout: fetch `inventoryQty` + `averageCost` from DB (bukan frontend)
- Stock alert: `purchaseUnit` display, strict `<` threshold
- Attendance `isFulltime`: cek `position` saja, bukan `wageType`
- Lychee Can: `purchaseUnit` diubah dari `BOX` ke `CAN`

### Payroll (Maret 2026)
- 9 karyawan + 1 supplier payment (Gabriella Pastry)
- Total gaji: Rp 26,737,770 + bank fee Rp 2,500
- Gabriella: Rp 11,115,000 → recorded as OP-13 (Other Expenses), bukan HR
- Journal: Dr. HR-01 + Dr. OP-13 + Dr. OP-06 / Cr. CASH-01

### Employees
- **Caitlyn**: BARISTA (baru)
- **Adella**: BARISTA (baru)
- **Gabriella**: diubah dari employee → **Supplier** (GABRIELLA Pastry)
- **Salsa**: PARTTIME (existing, baseSalary 0)

---

## 14. Sick/Leave (Sakit/Cuti) — 9 Apr 2026

Barista sakit/cuti tetap dapat gaji pokok (1x shift rate).

#### `POST /api/attendance`
**Body untuk sakit/cuti:**
```json
{
  "employeeId": "uuid",
  "type": "SICK",
  "timestamp": "2026-04-09T09:00:00+07:00",
  "isLate": false,
  "lateMinutes": 0,
  "latePenalty": 0
}
```
> - `type`: `"SICK"` (sakit) atau `"LEAVE"` (cuti) — selain `"CLOCK_IN"` / `"CLOCK_OUT"`
> - Timestamp: tanggal sakit/cuti, jam tidak penting (set 09:00 default)

**Payroll calculation:**
- SICK/LEAVE = **1x shift rate** (gaji pokok)
- **Tanpa** uang makan
- **Tanpa** denda telat
- Tampil di slip gaji sebagai "Sakit" atau "Cuti"

**UI:** Backoffice → Attendance → tombol "Sakit / Cuti" (orange) → pilih karyawan + tipe + tanggal

**Contoh:** Steven (shift rate Rp 100K) sakit 1 hari → payroll hitung Rp 100K (bukan Rp 125K yang include meal).

### `POST /api/purchase-orders/:id/pay`
Mark semua receipt UNPAID → PAID. Journal: Dr. AP (LI-01) / Cr. Cash (CASH-01).
> Response: `{ success: true, paidAmount: 2083242 }`

### `GET /api/moka/sync-history`
Riwayat sync per tanggal: revenue (REV-01), COGS (COGS-01), item count.

### `GET /api/moka/sync-history/:referenceId`
Detail stock deductions per sync: item name, qty deducted, remaining balance.

### `GET /api/inventory/batch-history`
Riwayat batch production + opname per tanggal.

### `GET /api/inventory/opname-history?date=YYYY-MM-DD`
Opname history. Tanpa date = summary. Dengan date = detail per item.

### `GET /api/payroll/preview?periodStart=...&periodEnd=...`
Live preview gaji semua karyawan (read-only). Include SICK/LEAVE.

### `POST /api/payroll/bulk`
Bulk pay selected employees.
```json
{ "periodStart": "2026-04-01", "periodEnd": "2026-04-30", "employeeIds": ["uuid1", "uuid2"] }
```

### `DELETE /api/attendance/:id`
Delete attendance record.

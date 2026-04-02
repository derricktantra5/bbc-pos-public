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

## 2. Konsep Penting: Satuan Ganda

**JANGAN salah baca kolom harga!** Sistem pakai dua satuan:

| Field DB | Artinya | Contoh |
|---|---|---|
| `average_cost` | Harga per **unit resep** (ml / gr / pcs) | Rp 207/ml |
| `units_per_pkg` | Berapa unit resep dalam 1 unit beli | 700 (ml per BOTTLE) |
| `average_cost × units_per_pkg` | **Harga per unit beli (BOX/BOTTLE/KG)** | Rp 144.900/BOTTLE |
| `unit` | Unit pembelian (BOX, BOTTLE, KG, dll) | BOTTLE |

**Contoh Torani Irish Cream:**
- `average_cost` = `180.56` → Rp 180,56 **per ml**
- `units_per_pkg` = `750` → 750 ml per BOTTLE
- Harga per BOTTLE = 180.56 × 750 = **Rp 135.420**

**Bot harus selalu hitung `average_cost × units_per_pkg` untuk dapat harga per BOX/BOTTLE.**

---

## 3. Tabel Database Utama

### `inventory_items` — Bahan Baku
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | string (cuid) | Primary key |
| `name` | string | Nama bahan |
| `unit` | string | Unit **pembelian**: BOX, BOTTLE, KG, GALON, PACK, CAN, POUCH, BAG |
| `average_cost` | float | Harga per **unit resep** (ml/gr/pcs) — hasil MAC |
| `units_per_pkg` | float | Unit resep per unit beli (mis. 700 ml/BOTTLE) |
| `delivery_target` | string | "CAFE" atau "WAREHOUSE" — tujuan default PO |
| `supplier_id` | string | FK ke `suppliers` |
| `buffer_limit` | via stocks | Lihat tabel `stocks` |

### `stocks` — Stok Per Lokasi
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | string | Primary key |
| `inventory_item_id` | string | FK ke `inventory_items` |
| `location_id` | string | FK ke `locations` |
| `quantity` | float | Stok dalam unit **pembelian** (BOX/BOTTLE/KG) |
| `buffer_limit` | float | Batas minimum stok (hanya CAFE yang non-zero) |

### `locations` — Lokasi Gudang/Cafe
| Kolom | Keterangan |
|---|---|
| `id` | Primary key |
| `name` | "BBC Cafe" atau "BBC Warehouse" |
| `type` | "CAFE" atau "WAREHOUSE" |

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
| `location_id` | Tujuan pengiriman (CAFE atau WAREHOUSE) |
| `status` | "PENDING" → "PARTIAL" → "RECEIVED" |
| `total_amount` | Total nilai PO |
| `created_at` | Tanggal PO dibuat |

### `purchase_order_items`
| Kolom | Keterangan |
|---|---|
| `purchase_order_id` | FK ke PO |
| `inventory_item_id` | FK ke bahan baku |
| `quantity_ordered` | Qty dalam unit **pembelian** |
| `unit_price` | Harga per unit **pembelian** |
| `quantity_received` | Sudah diterima |

### `expenses` — Pengeluaran Operasional
| Kolom | Keterangan |
|---|---|
| `date` | Tanggal pengeluaran |
| `ledger_group` | "OPERATIONAL", "MARKETING", "HR", "ASSET" |
| `account_name` | Nama kategori (bebas teks) |
| `amount` | Nominal Rp |
| `description` | Keterangan |
| `coa_id` | Auto-assigned ke COA |

### `chart_of_accounts` (COA)
| Kode | Nama | Group |
|---|---|---|
| CASH-01 | Kas | CASH |
| CASH-02 | Bank BCA | CASH |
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

### Inventory & Bahan Baku

#### `GET /api/inventory`
List semua bahan baku beserta stok semua lokasi.

**Response:**
```json
[
  {
    "id": "clxxx",
    "name": "Matcha Heizl",
    "unit": "KG",
    "averageCost": 1150,
    "unitsPerPkg": 1000,
    "deliveryTarget": "WAREHOUSE",
    "supplier": { "id": "...", "name": "Heizl Indonesia" },
    "stocks": [
      { "quantity": 2, "location": { "name": "BBC Cafe", "type": "CAFE" } },
      { "quantity": 29, "location": { "name": "BBC Warehouse", "type": "WAREHOUSE" } }
    ]
  }
]
```

> **Harga per KG** = `averageCost × unitsPerPkg` = 1150 × 1000 = Rp 1.150.000/KG

#### `GET /api/inventory/low-stock`
List bahan yang stok cafe-nya di bawah `bufferLimit`.

#### `GET /api/inventory/last-po-cost`
Harga terakhir PO per item — berguna untuk estimasi harga terbaru.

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
  "items": [
    {
      "inventoryItemId": "clzzz",
      "quantity": 5,
      "unitPrice": 144900
    }
  ]
}
```
> `quantity` = jumlah unit beli (BOX/BOTTLE/KG)
> `unitPrice` = harga per unit beli (= `averageCost × unitsPerPkg`)

#### `POST /api/purchase-orders/:id/receive`
Terima barang dari PO. **Ini yang update `averageCost` (MAC) otomatis.**

**Body:**
```json
{
  "isCredit": false,
  "items": [
    { "poItemId": "clxxx", "quantityReceived": 3 }
  ]
}
```

#### `GET /api/purchase-orders/:id`
Detail satu PO.

#### `PATCH /api/purchase-orders/:id`
Update status PO.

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
List semua supplier.

**Response:**
```json
[{ "id": "clxxx", "name": "Heizl Indonesia", "contact": "08xxx" }]
```

#### `POST /api/suppliers`
Tambah supplier baru.

---

### Locations

#### `GET /api/locations`
```json
[
  { "id": "clxxx", "name": "BBC Cafe", "type": "CAFE" },
  { "id": "clyyy", "name": "BBC Warehouse", "type": "WAREHOUSE" }
]
```

---

### Stock Transfer (Gudang → Cafe)

#### `POST /api/inventory/transfers`
**Body:**
```json
{
  "fromLocationId": "warehouse-id",
  "toLocationId":   "cafe-id",
  "items": [
    { "inventoryItemId": "clxxx", "quantity": 5 }
  ]
}
```

**Response (201):**
```json
{
  "transfer": { "id": "...", "items": [...] },
  "shortfalls": [
    { "name": "Sedotan Kecil", "requested": 2, "available": 0, "shortage": 2 }
  ],
  "autoPOs": [
    { "supplier": "Supplier ABC", "items": ["Sedotan Kecil (2 PCS)"] }
  ]
}
```

**Behavior jika stok gudang tidak mencukupi:**
- Item yang stoknya ada (partial atau full): tetap ditransfer sesuai ketersediaan, `TRANSFER_OUT` dicatat di `stock_ledger`.
- Item yang kurang: masuk ke `shortfalls[]`. **PO PENDING otomatis dibuat per supplier** untuk kekurangannya.
- WA notifikasi langsung dikirim ke grup: `"⚠️ STOK GUDANG TIDAK MENCUKUPI"` dengan daftar item kurang + daftar PO yang dibuat.
- Transfer tetap berhasil (tidak throw error). Owner perlu approve PO di halaman Purchase Orders.

**WA notification (low stock after opname):**
Setelah opname POST, jika ada item di bawah `minStock`, dikirim pesan ke grup:
```
🔴 STOK MENIPIS — <Nama Lokasi>
• Nama Item — sisa X UNIT (min Y UNIT)
_Segera lakukan Stock Transfer atau buat PO._
```

---

### Absensi (Attendance)

#### `GET /api/attendance?from=2026-04-01&to=2026-04-30`
List absensi periode tertentu, include `employee`.

#### `POST /api/attendance`
Catat clock-in/out karyawan.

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
| `type` | string | "CLOCK_IN" atau "CLOCK_OUT" |
| `shift_type` | string? | Nama shift: "Pagi Weekday", "Middle", "Sore Weekday", "Sore PT", "Long Shift", dsb |
| `timestamp` | datetime | Waktu clock in/out (default now) |
| `is_late` | bool | true jika lateMinutes > 0 |
| `late_minutes` | int | Menit telat setelah toleransi (10 menit) |
| `late_penalty` | float | Denda: ≥10min→10k, ≥30min→30k, ≥60min→50k |
| `latitude` / `longitude` | float? | GPS selfie |
| `photo_url` | text? | URL foto selfie |
| `is_out_of_range` | bool | GPS di luar radius cafe |

**Toleransi keterlambatan:** 10 menit. Jika rawLate ≤ 10 → tidak dihitung telat. Denda berdasarkan `lateMinutes` (setelah dikurangi toleransi).

**Tipe Shift & Jam:**
| Shift | Posisi | Hari | Jam |
|---|---|---|---|
| Pagi Weekday | FULLTIME | Senin–Sabtu | 08:30–16:45 |
| Pagi Weekend | FULLTIME | Minggu | 06:30–14:45 |
| Sore Weekday | FULLTIME | Senin–Sabtu | 16:30–00:30 |
| Sore Weekend | FULLTIME | Minggu | 14:30–22:30 |
| Long Shift Weekday | FULLTIME | Senin–Sabtu | 08:30–00:30 (16 jam) |
| Long Shift Weekend | FULLTIME | Minggu | 06:30–22:30 (16 jam) |
| Overtime | FULLTIME/HEADBAR | Minggu saja | 14:30–01:00 (~10.5 jam) |
| Middle | PARTTIME | Semua | 10:30–18:30 |
| Pagi (PT) | PARTTIME | Semua | 09:30–17:30 |
| Sore (PT) | PARTTIME | Semua | 16:30–00:30 |
| Malam | PARTTIME | Semua | 17:00–01:00 |

**Overtime restrictions:** Hanya tampil di dropdown absensi jika hari = Minggu dan employee.position ≠ PARTTIME.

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

## 5. Cara Pakai di Bot WA

```javascript
const BASE = "https://pos.bigbrewcoffee.id";
const TOKEN = process.env.WA_SERVICE_TOKEN;

const headers = {
  "Content-Type": "application/json",
  "Authorization": `Bearer ${TOKEN}`
};

// Ambil semua bahan baku
const res = await fetch(`${BASE}/api/inventory`, { headers });
const items = await res.json();

// Hitung harga per BOX/BOTTLE/KG:
const hargaPerUnit = item.averageCost * item.unitsPerPkg;

// Buat PO
await fetch(`${BASE}/api/purchase-orders`, {
  method: "POST",
  headers,
  body: JSON.stringify({ supplierId, locationId, items: [...] })
});
```

---

## 6. Error Handling

Semua endpoint return JSON:
```json
{ "error": "pesan error" }
```
dengan HTTP status 400/404/500.

Jika 401/307 redirect ke `/api/auth/signin` → token WA salah atau tidak ada.

---

## 7. Field yang Sering Salah

| ❌ Salah | ✅ Benar |
|---|---|
| Pakai `averageCost` sebagai harga/unit beli | `averageCost × unitsPerPkg` |
| Pakai `quantity` dari stocks langsung sebagai gr/ml | `quantity` sudah dalam unit beli (BOX/KG) |
| POST expense tanpa `ledgerGroup` | Wajib isi `ledgerGroup` |
| PO `unitPrice` diisi harga/ml | Isi harga per **unit beli** |

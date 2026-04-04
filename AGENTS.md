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
| `type` | string | `INGREDIENT`, `SEMI_FINISHED`, `SUPPLY`, `PASTRY` |
| `unit` | string | Unit resep: `gram`, `pcs`, `shot`, `serving` |
| `purchase_unit` | string? | Unit beli fisik: `BOTTLE`, `KG`, `GALON`, `BAG`, `BOX`, `PACK`, `POUCH`, `CAN`, `KARUNG` — NULL jika sama dengan unit |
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
| `status` | `PENDING` → `PARTIAL` → `RECEIVED` |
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
> - `needFromPO` = sisa shortage yang harus di-PO
> - `unitPrice` = `averageCost × unitsPerPkg` (harga per unit beli)
> - `warehouseShortages` = item gudang yang juga under buffer — perlu reorder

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

**Body:**
```json
{
  "isCredit": false,
  "items": [
    { "poItemId": "clxxx", "quantityReceived": 3 }
  ]
}
```
> `quantityReceived` = dalam unit beli. Sistem otomatis konversi ke gram untuk update `average_cost`.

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
| `shift_type` | string? | Nama shift |
| `timestamp` | datetime | Waktu clock in/out (default now) |
| `is_late` | bool | true jika lateMinutes > 0 |
| `late_minutes` | int | Menit telat setelah toleransi 10 menit |
| `late_penalty` | float | Denda: ≥10min→10k, ≥30min→30k, ≥60min→50k |
| `latitude` / `longitude` | float? | GPS selfie |
| `photo_url` | text? | URL foto selfie |
| `is_out_of_range` | bool | GPS di luar radius cafe |

**Tipe Shift & Jam:**
| Shift | Posisi | Hari | Jam |
|---|---|---|---|
| Pagi Weekday | FULLTIME | Senin–Sabtu | 08:30–16:45 |
| Pagi Weekend | FULLTIME | Minggu | 06:30–14:45 |
| Sore Weekday | FULLTIME | Senin–Sabtu | 16:30–00:30 |
| Sore Weekend | FULLTIME | Minggu | 14:30–22:30 |
| Long Shift Weekday | FULLTIME | Senin–Sabtu | 08:30–00:30 |
| Long Shift Weekend | FULLTIME | Minggu | 06:30–22:30 |
| Overtime | FULLTIME/HEADBAR | Minggu saja | 14:30–01:00 |
| Middle | PARTTIME | Semua | 10:30–18:30 |
| Pagi (PT) | PARTTIME | Semua | 09:30–17:30 |
| Sore (PT) | PARTTIME | Semua | 16:30–00:30 |
| Malam | PARTTIME | Semua | 17:00–01:00 |

> Overtime hanya muncul di dropdown jika hari = Minggu dan `employee.position ≠ PARTTIME`.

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

### Opname — Stok Menipis
Trigger: `POST /api/inventory/opname` jika ada item **strictly di bawah** threshold (`<`, bukan `<=`).

**Threshold priority:** `Stock.bufferLimit` (per-lokasi) → fallback ke `InventoryItem.minStock` (global).
**Unit display:** `purchaseUnit` (BOTTLE, KG, GALON) — bukan `unit` (gram).

```
🔴 STOK MENIPIS — BBC Cafe

• Monin Hazelnut — sisa 0.5 BOTTLE (min 2 BOTTLE)
• Air Cleo — sisa 0.3 GALON (min 1 GALON)

_Segera lakukan Stock Transfer atau buat PO._
```

> Item dengan stok **sama dengan** buffer (misal: stok 2, buffer 2) **TIDAK** masuk notifikasi.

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

## 8. Error Handling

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

## 11. Attendance Edit/Delete

#### `PATCH /api/attendance/:id`
Edit timestamp, type, atau shiftType.

#### `DELETE /api/attendance/:id`
Hapus record absensi.

UI: Tombol edit (pensil) dan delete (trash) di halaman `/employees/attendance`.

---

## 12. ½ Shift (wageMultiplier)

ShiftTemplate sekarang punya field `wageMultiplier` (Float, default 1.0):
- Normal shift: `wageMultiplier = 1.0`
- Long shift: `wageMultiplier = 2.0`
- Half shift: `wageMultiplier = 0.5`

Payroll calculation: `shiftEarnings += shiftRate × wageMultiplier`

Attendance POST: jika tidak ada ScheduledShift, cari ShiftTemplate by `name` match dari `shiftType` string.

---

## 13. Opname History

#### `GET /api/inventory/opname-history`
Summary opname per tanggal.

#### `GET /api/inventory/opname-history?date=YYYY-MM-DD`
Detail opname per item untuk tanggal tertentu.

UI: `/inventory/opname-history` — kartu per tanggal, expand untuk detail, filter selisih.

---

## 14. Sales Report Timezone

Semua transaksi disimpan dalam UTC di MySQL. Query sales report menggunakan **Jakarta timezone (UTC+7)**.
Frontend mengirim tanggal format `YYYY-MM-DD`, API mengkonversi ke UTC window:
- "2026-04-03" = `2026-04-02T17:00:00Z` sampai `2026-04-03T16:59:59Z`

---

## 15. Field yang Sering Salah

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

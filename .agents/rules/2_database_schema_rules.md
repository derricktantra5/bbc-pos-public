---
description: Prisma Database Schema Rules and definitions
glob: "prisma/schema.prisma"
---
// BBC Micro-ERP Prisma Schema
// Source of truth: docs/2_database_schema_rules.md

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

// ============================================
// MASTER DATA & CHART OF ACCOUNTS
// ============================================

model ChartOfAccount {
  id          String  @id @default(uuid())
  code        String  @unique // e.g., "OP-01"
  name        String // e.g., "Listrik"
  ledgerGroup String  @map("ledger_group") // "OPERATIONAL", "MARKETING", "HR", "ASSET"
  isActive    Boolean @default(true) @map("is_active")

  expenses     Expense[]
  journalLines JournalLine[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("chart_of_accounts")
}

model Supplier {
  id      String  @id @default(uuid())
  name    String
  contact String?
  address String? @db.Text

  purchaseOrders PurchaseOrder[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("suppliers")
}

model Category {
  id   String @id @default(uuid())
  name String @unique // "Coffee", "Non-Coffee", "Pastry"

  products Product[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("categories")
}

model Modifier {
  id   String @id @default(uuid())
  name String // "Ice", "Sugar", "Shot"

  options ModifierOption[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("modifiers")
}

model ModifierOption {
  id              String  @id @default(uuid())
  modifierId      String  @map("modifier_id")
  name            String // "Normal", "Less", "Extra"
  priceDelta      Float   @default(0) @map("price_delta")
  inventoryItemId String? @map("inventory_item_id") // Link strictly to InventoryItem

  modifier      Modifier       @relation(fields: [modifierId], references: [id], onDelete: Cascade)
  inventoryItem InventoryItem? @relation(fields: [inventoryItemId], references: [id])

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("modifier_options")
}

// ============================================
// LOCATION & INVENTORY
// ============================================

model Location {
  id        String @id @default(uuid())
  name      String // e.g., "Gudang Utama", "Cafe Serpong"
  type      String // "WAREHOUSE", "CAFE"
  latitude  Float?
  longitude Float?

  stocks         Stock[]
  transfersIn    StockTransfer[] @relation("TransferTo")
  transfersOut   StockTransfer[] @relation("TransferFrom")
  purchaseOrders PurchaseOrder[]
  opnames        StockOpname[]
  shifts         Shift[]
  transactions   Transaction[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("locations")
}

model InventoryItem {
  id            String @id @default(uuid())
  name          String
  type          String // "INGREDIENT", "SUPPLY", "DIRECT_SELL"
  unit          String // "gram", "ml", "pcs"
  minStock      Float  @default(0) @map("min_stock")
  averageCost   Float  @default(0) @map("average_cost") // MA Cost calculated ON RECEIPT
  fixedCogs     Float  @default(0) @map("fixed_cogs") // For DIRECT_SELL
  defaultSource String @default("INTERNAL") @map("default_source") // "INTERNAL", "EXTERNAL"

  stocks          Stock[]
  recipeDetails   RecipeDetail[]
  transferItems   TransferItem[]
  purchaseItems   PurchaseOrderItem[]
  opnames         StockOpname[]
  ledgerEntries   StockLedger[]
  modifierOptions ModifierOption[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("inventory_items")
}

model Stock {
  id              String @id @default(uuid())
  locationId      String @map("location_id")
  inventoryItemId String @map("inventory_item_id")
  quantity        Float  @default(0) // Physical stock
  bufferLimit     Float  @default(0) @map("buffer_limit") // Trigger for WA Fonnte / Auto PO

  location      Location      @relation(fields: [locationId], references: [id])
  inventoryItem InventoryItem @relation(fields: [inventoryItemId], references: [id])

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@unique([locationId, inventoryItemId])
  @@map("stocks")
}

model StockLedger {
  id              String   @id @default(uuid())
  inventoryItemId String   @map("inventory_item_id")
  locationId      String   @map("location_id")
  transactionType String   @map("transaction_type") // PO_RECEIVE, SALE, TRANSFER, OPNAME_LOSS
  referenceId     String   @map("reference_id") // PO ID, Sales ID, etc.
  quantityChange  Float    @map("quantity_change") // positive or negative
  balance         Float // Resulting balance
  costAtTime      Float    @map("cost_at_time") // Average cost snapshot
  date            DateTime @default(now())

  inventoryItem InventoryItem @relation(fields: [inventoryItemId], references: [id])

  @@map("stock_ledgers")
}

// ============================================
// STOCK TRANSFERS
// ============================================

model StockTransfer {
  id             String @id @default(uuid())
  fromLocationId String @map("from_location_id")
  toLocationId   String @map("to_location_id")
  status         String @default("PENDING") // "PENDING", "IN_TRANSIT", "RECEIVED"

  fromLocation Location       @relation("TransferFrom", fields: [fromLocationId], references: [id])
  toLocation   Location       @relation("TransferTo", fields: [toLocationId], references: [id])
  items        TransferItem[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("stock_transfers")
}

model TransferItem {
  id              String @id @default(uuid())
  transferId      String @map("transfer_id")
  inventoryItemId String @map("inventory_item_id")
  quantity        Float

  transfer      StockTransfer @relation(fields: [transferId], references: [id])
  inventoryItem InventoryItem @relation(fields: [inventoryItemId], references: [id])

  @@map("transfer_items")
}

// ============================================
// PRODUCTS & RECIPES (BOM)
// ============================================

model Product {
  id           String  @id @default(uuid())
  name         String
  categoryId   String? @map("category_id")
  description  String? @db.Text
  basePrice    Float   @map("base_price")
  gojekPrice   Float   @default(0) @map("gojek_price")
  grabPrice    Float   @default(0) @map("grab_price")
  imageUrl     String? @map("image_url") // Optional image path for POS display
  hasModifiers Boolean @default(false) @map("has_modifiers")
  modifierIds String? @db.Text

  category         Category?         @relation(fields: [categoryId], references: [id])
  recipes          RecipeDetail[]
  transactionItems TransactionItem[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("products")
}

model RecipeDetail {
  id              String @id @default(uuid())
  productId       String @map("product_id")
  inventoryItemId String @map("inventory_item_id")
  quantityNeeded  Float  @map("quantity_needed")

  product       Product       @relation(fields: [productId], references: [id])
  inventoryItem InventoryItem @relation(fields: [inventoryItemId], references: [id])

  @@map("recipe_details")
}

// ============================================
// MEMBERS & LOYALTY
// ============================================

model Member {
  id       String @id @default(uuid())
  name     String
  phone    String @unique
  cupCount Int    @default(0) @map("cup_count")

  transactions Transaction[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("members")
}

// ============================================
// TRANSACTIONS (POS)
// ============================================

model Transaction {
  id             String   @id @default(uuid())
  date           DateTime @default(now())
  totalGross     Float    @map("total_gross")
  paymentMethod  String   @map("payment_method") // "CASH", "EDC", "GRABFOOD", "GOFOOD", "QRIS"
  cogsTotal      Float    @default(0) @map("cogs_total")
  taxAmount      Float    @default(0) @map("tax_amount")
  discountAmount Float    @default(0) @map("discount_amount")
  memberId       String?  @map("member_id")
  locationId     String?  @map("location_id")

  status         String   @default("COMPLETED") // COMPLETED, VOIDED
  voidReason     String?  @map("void_reason")

  member   Member?           @relation(fields: [memberId], references: [id])
  location Location?         @relation(fields: [locationId], references: [id])
  items    TransactionItem[]

  createdAt DateTime @default(now()) @map("created_at")

  @@map("transactions")
}

model TransactionItem {
  id            String  @id @default(uuid())
  transactionId String  @map("transaction_id")
  productId     String  @map("product_id")
  quantity      Int
  priceAtSale   Float   @map("price_at_sale")
  modifiers     String? @db.Text // JSON string: { "Ice": "Less", "Sugar": "Normal" }

  transaction Transaction @relation(fields: [transactionId], references: [id], onDelete: Cascade)
  product     Product     @relation(fields: [productId], references: [id])

  @@map("transaction_items")
}

// ============================================
// EMPLOYEES, ATTENDANCE & KASBON
// ============================================

model Employee {
  id         String @id @default(uuid())
  name       String
  role       String @default("BARISTA") // "BARISTA", "MANAGER", "ADMIN"
  baseSalary Float  @map("base_salary")
  pin        String @default("1234")

  attendances  Attendance[]
  cashAdvances CashAdvance[]
  payrolls     Payroll[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("employees")
}

model Attendance {
  id           String   @id @default(uuid())
  employeeId   String   @map("employee_id")
  type         String   @default("CLOCK_IN") // "CLOCK_IN" or "CLOCK_OUT"
  timestamp    DateTime @default(now())
  photoUrl     String?  @map("photo_url") @db.Text
  latitude     Float?
  longitude    Float?
  isLate       Boolean  @default(false) @map("is_late")
  isOutOfRange Boolean  @default(false) @map("is_out_of_range")

  employee Employee @relation(fields: [employeeId], references: [id])

  createdAt DateTime @default(now()) @map("created_at")

  @@map("attendances")
}

model Expense {
  id          String   @id @default(uuid())
  date        DateTime @default(now())
  ledgerGroup String   @map("ledger_group") // "OPERATIONAL", "MARKETING", "HR", "ASSET"
  accountName String?  @map("account_name")
  coaId       String?  @map("coa_id") // Link to ChartOfAccount
  amount      Float
  description String   @db.Text

  coa ChartOfAccount? @relation(fields: [coaId], references: [id])

  createdAt DateTime @default(now()) @map("created_at")

  @@map("expenses")
}

// ============================================
// PURCHASE ORDERS & ACCOUNTS PAYABLE
// ============================================

model PurchaseOrder {
  id             String   @id @default(uuid())
  locationId     String   @map("location_id")
  supplierId     String?  @map("supplier_id")
  legacySupplier String?  @map("supplier") // Kept for AP fallback
  date           DateTime @default(now())
  status         String   @default("PENDING") // PENDING, PARTIAL_RECEIVED, COMPLETED, CANCELLED
  totalAmount    Float    @map("total_amount")

  location Location            @relation(fields: [locationId], references: [id])
  supplier Supplier?           @relation(fields: [supplierId], references: [id])
  items    PurchaseOrderItem[]
  receipts POReceipt[]         @relation("POToReceipt")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("purchase_orders")
}

model PurchaseOrderItem {
  id               String @id @default(uuid())
  purchaseOrderId  String @map("purchase_order_id")
  inventoryItemId  String @map("inventory_item_id")
  quantityOrdered  Float  @map("quantity_ordered")
  quantityReceived Float  @default(0) @map("quantity_received")
  unitPrice        Float  @map("unit_price")
  subtotal         Float

  purchaseOrder PurchaseOrder   @relation(fields: [purchaseOrderId], references: [id])
  inventoryItem InventoryItem   @relation(fields: [inventoryItemId], references: [id])
  receiptItems  POReceiptItem[]

  @@map("purchase_order_items")
}

model POReceipt {
  id              String   @id @default(uuid())
  purchaseOrderId String   @map("purchase_order_id")
  date            DateTime @default(now())
  amountBilled    Float    @map("amount_billed")
  paymentStatus   String   @default("UNPAID") // UNPAID, PARTIAL, PAID

  purchaseOrder PurchaseOrder   @relation("POToReceipt", fields: [purchaseOrderId], references: [id])
  items         POReceiptItem[]
  payments      APPayment[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("po_receipts")
}

model POReceiptItem {
  id               String @id @default(uuid())
  receiptId        String @map("receipt_id")
  poItemId         String @map("po_item_id")
  quantityReceived Float  @map("quantity_received")

  receipt POReceipt         @relation(fields: [receiptId], references: [id])
  poItem  PurchaseOrderItem @relation(fields: [poItemId], references: [id])

  @@map("po_receipt_items")
}

model APPayment {
  id        String   @id @default(uuid())
  receiptId String   @map("receipt_id")
  date      DateTime @default(now())
  amount    Float
  method    String   @default("BANK_TRANSFER")

  receipt POReceipt @relation(fields: [receiptId], references: [id])

  createdAt DateTime @default(now()) @map("created_at")

  @@map("ap_payments")
}

model StockOpname {
  id              String   @id @default(uuid())
  locationId      String   @map("location_id")
  inventoryItemId String   @map("inventory_item_id")
  systemQty       Float    @map("system_qty")
  physicalQty     Float    @map("physical_qty")
  difference      Float
  date            DateTime @default(now())

  location      Location      @relation(fields: [locationId], references: [id])
  inventoryItem InventoryItem @relation(fields: [inventoryItemId], references: [id])

  @@map("stock_opnames")
}

// ==========================================
model CashAdvance {
  id          String   @id @default(uuid())
  employeeId  String   @map("employee_id")
  employee    Employee @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  amount      Float
  status      String   @default("UNPAID") // "UNPAID", "PAID"
  description String?  @db.Text
  date        DateTime @default(now())

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("cash_advances")
}

model Payroll {
  id                        String   @id @default(uuid())
  employeeId                String   @map("employee_id")
  employee                  Employee @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  periodStart               DateTime @map("period_start")
  periodEnd                 DateTime @map("period_end")
  baseSalary                Float    @map("base_salary")
  totalLateDeduction        Float    @default(0) @map("total_late_deduction")
  totalCashAdvanceDeduction Float    @default(0) @map("total_cash_advance_deduction")
  netSalary                 Float    @map("net_salary")
  date                      DateTime @default(now())

  createdAt DateTime @default(now()) @map("created_at")

  @@map("payrolls")
}

// ============================================
// GENERAL LEDGER (DOUBLE-ENTRY)
// ============================================

model JournalEntry {
  id          String   @id @default(uuid())
  date        DateTime @default(now())
  referenceId String?  @map("reference_id") // ID of POS transaction, PO receipt, etc
  description String   @db.Text

  lines JournalLine[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("journal_entries")
}

model JournalLine {
  id             String @id @default(uuid())
  journalEntryId String @map("journal_entry_id")
  coaId          String @map("coa_id")
  debit          Float  @default(0)
  credit         Float  @default(0)

  journalEntry JournalEntry   @relation(fields: [journalEntryId], references: [id], onDelete: Cascade)
  coa          ChartOfAccount @relation(fields: [coaId], references: [id])

  @@map("journal_lines")
}

// ============================================
// PROMO & TAXES (PHASE 7.3)
// ============================================

model Tax {
  id        String   @id @default(uuid())
  name      String // e.g. "PB1", "Service Charge"
  rate      Float // e.g. 10 for 10%
  isActive  Boolean  @default(true) @map("is_active")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("taxes")
}

model Promo {
  id        String   @id @default(uuid())
  name      String // e.g. "Opening Promo"
  scope     String // "GLOBAL", "CATEGORY", "ITEM"
  type      String // "PERCENTAGE", "FLAT"
  value     Float
  isActive  Boolean  @default(true) @map("is_active")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("promos")
}

model Shift {
  id           String   @id @default(uuid())
  locationId   String   @map("location_id")
  openedAt     DateTime @default(now()) @map("opened_at")
  closedAt     DateTime? @map("closed_at")
  openedBy     String?  @map("opened_by")
  closedBy     String?  @map("closed_by")
  
  startingCash Float    @default(0) @map("starting_cash")
  expectedCash Float    @default(0) @map("expected_cash")
  actualCash   Float?   @map("actual_cash")
  
  location    Location @relation(fields: [locationId], references: [id])
  
  createdAt   DateTime @default(now()) @map("created_at")

  @@map("shifts")
}

# DATABASE SCHEMA RULES (PRISMA)
// AI INSTRUCTION: Strictly follow this architecture for all database interactions. Do not change relationships without explicit prompt.

// ============================================
// LOCATION & INVENTORY
// ============================================

model Location {
  id   String @id @default(uuid())
  name String // e.g., "Gudang Utama", "Cafe Serpong"
  type String // "WAREHOUSE", "CAFE"

  stocks         Stock[]
  transfersIn    StockTransfer[] @relation("TransferTo")
  transfersOut   StockTransfer[] @relation("TransferFrom")
  purchaseOrders PurchaseOrder[]
  opnames        StockOpname[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("locations")
}

model InventoryItem {
  id          String @id @default(uuid())
  name        String
  type        String // "RAW", "SEMI_FINISHED"
  unit        String // "gram", "ml", "pcs"
  minStock    Float  @default(0)
  averageCost Float  @default(0) @map("average_cost") // Moving Average Cost

  stocks        Stock[]
  recipeDetails RecipeDetail[]
  transferItems TransferItem[]
  purchaseItems PurchaseOrderItem[]
  opnames       StockOpname[]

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
  id         String  @id @default(uuid())
  name       String
  category   String // "Coffee", "Non-Coffee", "Pastry"
  basePrice  Float   @map("base_price")
  grabMarkup   Float   @default(0) @map("grab_markup") // Markup for Ojol display
  imageUrl     String? @map("image_url") // Optional image path for POS display
  hasModifiers Boolean @default(false) @map("has_modifiers")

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
  id            String   @id @default(uuid())
  date          DateTime @default(now())
  totalGross    Float    @map("total_gross") // Tagihan kotor (bisa harga grab/normal)
  paymentMethod String   @map("payment_method") // "CASH", "EDC", "GRABFOOD", "GOFOOD", "QRIS"
  cogsTotal     Float    @default(0) @map("cogs_total") // Snapshot saat checkout
  memberId      String?  @map("member_id")

  member Member?           @relation(fields: [memberId], references: [id])
  items  TransactionItem[]

  createdAt DateTime @default(now()) @map("created_at")

  @@map("transactions")
}

model TransactionItem {
  id            String  @id @default(uuid())
  transactionId String  @map("transaction_id")
  productId     String  @map("product_id")
  quantity      Int
  priceAtSale   Float   @map("price_at_sale") // Snapshot of price (base or grab)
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
  id         String   @id @default(uuid())
  employeeId String   @map("employee_id")
  type       String   @default("CLOCK_IN") // "CLOCK_IN" or "CLOCK_OUT"
  timestamp  DateTime @default(now())
  photoUrl   String?  @map("photo_url") @db.Text
  latitude   Float?
  longitude  Float?
  isLate     Boolean  @default(false) @map("is_late")
  isOutOfRange Boolean @default(false) @map("is_out_of_range")

  employee Employee @relation(fields: [employeeId], references: [id])

  createdAt DateTime @default(now()) @map("created_at")

  @@map("attendances")
}


// ============================================
// EXPENSES (OPEX)
// ============================================

model Expense {
  id          String   @id @default(uuid())
  date        DateTime @default(now())
  ledgerGroup String   @map("ledger_group") // "OPERATIONAL", "MARKETING", "HR", "ASSET"
  accountName String   @map("account_name")
  amount      Float
  description String   @db.Text

  createdAt DateTime @default(now()) @map("created_at")

  @@map("expenses")
}

// ============================================
// PURCHASE ORDERS & SUPPLY CHAIN
// ============================================

model PurchaseOrder {
  id          String   @id @default(uuid())
  locationId  String   @map("location_id")
  supplier    String
  date        DateTime @default(now())
  status      String   @default("PENDING") // "PENDING", "COMPLETED"
  totalAmount Float    @map("total_amount")

  location Location            @relation(fields: [locationId], references: [id])
  items    PurchaseOrderItem[]

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("purchase_orders")
}

model PurchaseOrderItem {
  id              String @id @default(uuid())
  purchaseOrderId String @map("purchase_order_id")
  inventoryItemId String @map("inventory_item_id")
  quantity        Float
  unitPrice       Float  @map("unit_price")
  subtotal        Float

  purchaseOrder PurchaseOrder @relation(fields: [purchaseOrderId], references: [id])
  inventoryItem InventoryItem @relation(fields: [inventoryItemId], references: [id])

  @@map("purchase_order_items")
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

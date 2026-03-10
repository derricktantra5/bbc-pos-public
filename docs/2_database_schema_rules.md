# DATABASE SCHEMA RULES (PRISMA)
// AI INSTRUCTION: Strictly follow this architecture for all database interactions. Do not change relationships without explicit prompt.

model Location {
  id          String   @id @default(uuid())
  name        String   // e.g., "Gudang Utama", "Cafe Serpong"
  type        String   // "WAREHOUSE", "CAFE"
  stocks      Stock[]
  transfersIn StockTransfer[] @relation("TransferTo")
  transfersOut StockTransfer[] @relation("TransferFrom")
}

model InventoryItem {
  id             String   @id @default(uuid())
  name           String
  type           String   // "RAW" (Susu, Biji Kopi), "SEMI_FINISHED" (Foam, Caramel)
  unit           String   // "gram", "ml", "pcs"
  average_cost   Float    // Moving Average Cost (diupdate saat PO diterima)
  minStock       Float    @default(0) // Batas trigger WhatsApp Fonnte 
  stocks         Stock[]
  recipeDetails  RecipeDetail[]
}

model Stock {
  id              String   @id @default(uuid())
  locationId      String
  inventoryItemId String
  quantity        Float    // Physical stock
  buffer_limit    Float    // Trigger for WA Fonnte / Auto PO
  location        Location @relation(fields: [locationId], references: [id])
  inventoryItem   InventoryItem @relation(fields: [inventoryItemId], references: [id])
}

model StockTransfer {
  id              String   @id @default(uuid())
  fromLocationId  String
  toLocationId    String
  status          String   // "PENDING", "IN_TRANSIT", "RECEIVED"
  items           TransferItem[]
}

model TransferItem {
  id              String   @id @default(uuid())
  transferId      String
  inventoryItemId String
  quantity        Float
  transfer        StockTransfer @relation(fields: [transferId], references: [id])
}

model Product {
  id          String   @id @default(uuid())
  name        String
  category    String   // "Coffee", "Non-Coffee", "Pastry"
  base_price  Float
  grab_markup Float    // Percentage/Flat markup applied to base_price for Ojol display
  image_url   String?  // Optional image path for POS display
  recipes     RecipeDetail[]
}

model RecipeDetail {
  id              String   @id @default(uuid())
  productId       String
  inventoryItemId String
  quantity_needed Float
  product         Product  @relation(fields: [productId], references: [id])
  inventoryItem   InventoryItem @relation(fields: [inventoryItemId], references: [id])
}

model Member {
  id         String   @id @default(uuid())
  name       String
  phone      String   @unique
  cup_count  Int      @default(0)
}

model Transaction {
  id             String   @id @default(uuid())
  date           DateTime @default(now())
  total_gross    Float    // Tagihan kotor yang diinput (bisa harga grab/normal)
  payment_method String   // "CASH", "EDC", "GRABFOOD", "GOFOOD", "QRIS"
  cogs_total     Float    // Di-snapshot saat checkout (dari average_cost bahan baku)
  memberId       String?
}

model Employee {
  id          String   @id @default(uuid())
  name        String
  base_salary Float
  kasbon_bal  Float    @default(0)
  attendances Attendance[]
  kasbons     Kasbon[]
}

model Attendance {
  id          String   @id @default(uuid())
  employeeId  String
  clock_in    DateTime
  photo_url   String
  geotag      String
  is_late     Boolean  @default(false)
}

model Kasbon {
  id          String   @id @default(uuid())
  employeeId  String
  amount      Float
  status      String   // "UNPAID", "PAID"
}

model Expense {
  id             String   @id @default(uuid())
  date           DateTime @default(now())
  ledger_group   String   // "OPERATIONAL", "MARKETING", "HR", "ASSET"
  account_name   String   
  amount         Float
  description    String
}
model PurchaseOrder {
  id          String   @id @default(uuid())
  supplier    String
  date        DateTime @default(now())
  status      String   // "PENDING", "COMPLETED"
  totalAmount Float    @map("total_amount")

  items       PurchaseOrderItem[]

  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")
}

model PurchaseOrderItem {
  id              String   @id @default(uuid())
  purchaseOrderId String   @map("purchase_order_id")
  inventoryItemId String   @map("inventory_item_id")
  quantity        Float    // Inputted quantity (e.g. 10 kg)
  unitPrice       Float    @map("unit_price") // Cost per unit in this PO
  subtotal        Float

  purchaseOrder   PurchaseOrder @relation(fields: [purchaseOrderId], references: [id])
  inventoryItem   InventoryItem @relation(fields: [inventoryItemId], references: [id])
}

model StockOpname {
  id              String   @id @default(uuid())
  locationId      String   @map("location_id")
  inventoryItemId String   @map("inventory_item_id")
  systemQty       Float    @map("system_qty")
  physicalQty     Float    @map("physical_qty")
  difference      Float
  date            DateTime @default(now())

  location        Location      @relation(fields: [locationId], references: [id])
  inventoryItem   InventoryItem @relation(fields: [inventoryItemId], references: [id])

  @@map("stock_opnames")
}

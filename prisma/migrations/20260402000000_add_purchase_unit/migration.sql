-- AddColumn: purchase_unit to inventory_items
-- purchase_unit: the unit used for physical counting, PO, transfer, opname
-- unit: the recipe unit (ml, gram, pcs) used in recipes and COGS calculation
ALTER TABLE `inventory_items` ADD COLUMN `purchase_unit` VARCHAR(191) NULL;

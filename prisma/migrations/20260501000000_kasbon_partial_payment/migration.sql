-- AlterTable: Add partial payment fields to cash_advances
ALTER TABLE `cash_advances` ADD COLUMN `total_amount` DOUBLE NOT NULL DEFAULT 0;
ALTER TABLE `cash_advances` ADD COLUMN `paid_amount` DOUBLE NOT NULL DEFAULT 0;
ALTER TABLE `cash_advances` ADD COLUMN `monthly_deduction` DOUBLE NULL;

-- Data migration: set total_amount = amount for all existing records
UPDATE `cash_advances` SET `total_amount` = `amount` WHERE `total_amount` = 0;

-- Update status: PAID records stay PAID, UNPAID records where paid_amount > 0 become PARTIAL
UPDATE `cash_advances` SET `status` = 'PARTIAL' WHERE `status` = 'UNPAID' AND `paid_amount` > 0;

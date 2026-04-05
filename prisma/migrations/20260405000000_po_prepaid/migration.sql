-- Add prepaid flag to purchase orders
-- Prepaid POs have been paid upfront; receipts auto-mark as PAID
ALTER TABLE `purchase_orders` ADD COLUMN `is_prepaid` BOOLEAN NOT NULL DEFAULT FALSE;

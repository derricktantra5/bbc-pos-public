-- Add photo_url to po_receipts for barista delivery photos
ALTER TABLE `po_receipts` ADD COLUMN `photo_url` MEDIUMTEXT NULL;

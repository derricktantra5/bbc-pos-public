-- AlterTable: Add qr_code column to members table
ALTER TABLE `members` ADD COLUMN `qr_code` VARCHAR(191) NULL;

-- CreateIndex: Unique constraint on qr_code
CREATE UNIQUE INDEX `members_qr_code_key` ON `members`(`qr_code`);

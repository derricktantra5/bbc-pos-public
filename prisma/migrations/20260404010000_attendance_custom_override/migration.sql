-- Track custom schedule override on attendance
ALTER TABLE `attendances` ADD COLUMN `custom_start_time` VARCHAR(5) NULL;
ALTER TABLE `attendances` ADD COLUMN `custom_end_time` VARCHAR(5) NULL;

-- Upgrade photo_url from TEXT (64KB) to MEDIUMTEXT (16MB)
-- Fixes P2000 error on high-resolution phone cameras
ALTER TABLE `attendances` MODIFY `photo_url` MEDIUMTEXT NULL;

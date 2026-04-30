-- Add hours_worked to attendance for early leave proration
-- NULL = full shift (8 hours), otherwise prorated: shiftRate/8 × hoursWorked
ALTER TABLE `attendances` ADD COLUMN `hours_worked` DOUBLE NULL;

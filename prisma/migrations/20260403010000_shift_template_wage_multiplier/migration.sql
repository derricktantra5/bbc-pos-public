-- Add wage_multiplier to shift_templates
-- Enables fractional wage multipliers (e.g. 0.5 for half-shifts, 2.0 for long shifts)
ALTER TABLE `shift_templates` ADD COLUMN `wage_multiplier` DOUBLE NOT NULL DEFAULT 1.0;

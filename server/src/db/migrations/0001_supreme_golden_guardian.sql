ALTER TABLE `log_exercises` ADD `exercise_type` text DEFAULT 'strength' NOT NULL;--> statement-breakpoint
ALTER TABLE `log_exercises` ADD `notes` text;--> statement-breakpoint
ALTER TABLE `log_sets` ADD `duration_seconds` integer;--> statement-breakpoint
ALTER TABLE `log_sets` ADD `distance` real;--> statement-breakpoint
ALTER TABLE `log_sets` ADD `distance_unit` text DEFAULT 'km';--> statement-breakpoint
ALTER TABLE `template_exercises` ADD `exercise_type` text DEFAULT 'strength' NOT NULL;
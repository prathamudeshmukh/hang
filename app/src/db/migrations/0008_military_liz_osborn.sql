ALTER TABLE `items` ADD `archived_at` text;--> statement-breakpoint
ALTER TABLE `items` ADD `not_now_until` text;--> statement-breakpoint
ALTER TABLE `items` ADD `carry_on` integer DEFAULT false NOT NULL;
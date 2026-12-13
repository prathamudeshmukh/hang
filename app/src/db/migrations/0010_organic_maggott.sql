CREATE TABLE `evening_notes` (
	`night` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`slot` text NOT NULL,
	`fire_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `evening_prefs` (
	`id` integer PRIMARY KEY NOT NULL,
	`on` integer DEFAULT false NOT NULL,
	`asked` integer DEFAULT false NOT NULL,
	`hour` integer NOT NULL,
	`minute` integer NOT NULL
);

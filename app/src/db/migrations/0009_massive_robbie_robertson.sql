CREATE TABLE `up_next_picks` (
	`day` text NOT NULL,
	`slot` text NOT NULL,
	`item_id` text NOT NULL,
	`picked_at` text NOT NULL,
	`refill` integer DEFAULT false NOT NULL,
	`stamp_before` text,
	PRIMARY KEY(`day`, `slot`)
);

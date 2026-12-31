CREATE TABLE `item_pictures` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`position` integer NOT NULL,
	`image_url` text,
	`thumb_path` text,
	`thumb_w` integer,
	`thumb_h` integer,
	`updated_at` text,
	`deleted_at` text
);
--> statement-breakpoint
CREATE INDEX `item_pictures_item` ON `item_pictures` (`item_id`,`position`);
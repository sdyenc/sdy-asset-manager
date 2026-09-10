CREATE TABLE `asset_movements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_ref` text NOT NULL,
	`location` text NOT NULL,
	`start_date` text,
	`end_date` text,
	`note` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_asset_movements_asset_ref` ON `asset_movements` (`asset_ref`);--> statement-breakpoint
CREATE TABLE `assets` (
	`id` text PRIMARY KEY NOT NULL,
	`category_id` text NOT NULL,
	`management_no` text NOT NULL,
	`name` text NOT NULL,
	`specification` text,
	`purchase_date` text,
	`purchase_price` integer,
	`current_location` text,
	`manager` text,
	`status` text DEFAULT '보관 중' NOT NULL,
	`note` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_assets_management_no` ON `assets` (`management_no`);--> statement-breakpoint
CREATE INDEX `idx_assets_category_id` ON `assets` (`category_id`);--> statement-breakpoint
CREATE INDEX `idx_assets_current_location` ON `assets` (`current_location`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text DEFAULT 'custom' NOT NULL,
	`color` text DEFAULT 'emerald' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_categories_name` ON `categories` (`name`);
--> statement-breakpoint
PRAGMA optimize;

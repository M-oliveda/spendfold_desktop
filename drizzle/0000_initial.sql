CREATE TABLE `attachments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`expense_id` integer NOT NULL,
	`file_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`sha256` text NOT NULL,
	`content` blob NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`expense_id`) REFERENCES `expenses`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "attachments_mime_type" CHECK("attachments"."mime_type" IN ('image/png', 'image/jpeg', 'image/webp', 'application/pdf')),
	CONSTRAINT "attachments_size_range" CHECK("attachments"."size_bytes" > 0 AND "attachments"."size_bytes" <= 10485760),
	CONSTRAINT "attachments_sha256_length" CHECK(length("attachments"."sha256") = 64)
);
--> statement-breakpoint
CREATE INDEX `attachments_expense_id_idx` ON `attachments` (`expense_id`);--> statement-breakpoint
CREATE TABLE `audit_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer,
	`action` text NOT NULL,
	`entity` text NOT NULL,
	`entity_id` integer,
	`at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "audit_events_action" CHECK("audit_events"."action" IN ('CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'EXPORT', 'IMPORT'))
);
--> statement-breakpoint
CREATE INDEX `audit_events_at_idx` ON `audit_events` (`at`);--> statement-breakpoint
CREATE TABLE `classes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`family_id` integer NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `classes_name_unique` ON `classes` ("name" COLLATE NOCASE);--> statement-breakpoint
CREATE INDEX `classes_family_id_idx` ON `classes` (`family_id`);--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`class_id` integer NOT NULL,
	`spent_on` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`receipt_number` text,
	`notes` text,
	`created_by` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "expenses_amount_range" CHECK("expenses"."amount_minor" > 0 AND "expenses"."amount_minor" <= 1000000000000000),
	CONSTRAINT "expenses_spent_on_format" CHECK("expenses"."spent_on" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "expenses_receipt_number_length" CHECK("expenses"."receipt_number" IS NULL OR length("expenses"."receipt_number") <= 64),
	CONSTRAINT "expenses_notes_length" CHECK("expenses"."notes" IS NULL OR length("expenses"."notes") <= 1000)
);
--> statement-breakpoint
CREATE INDEX `expenses_spent_on_idx` ON `expenses` (`spent_on`);--> statement-breakpoint
CREATE INDEX `expenses_class_id_spent_on_idx` ON `expenses` (`class_id`,`spent_on`);--> statement-breakpoint
CREATE TABLE `families` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "families_name_length" CHECK(length("families"."name") BETWEEN 1 AND 80),
	CONSTRAINT "families_description_length" CHECK("families"."description" IS NULL OR length("families"."description") <= 500)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `families_name_unique` ON `families` ("name" COLLATE NOCASE);--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`currency` text NOT NULL,
	`report_title` text NOT NULL,
	`auto_lock_minutes` integer DEFAULT 15,
	`update_check_enabled` integer DEFAULT true NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "settings_single_row" CHECK("settings"."id" = 1),
	CONSTRAINT "settings_currency_code" CHECK(length("settings"."currency") = 3),
	CONSTRAINT "settings_auto_lock_range" CHECK("settings"."auto_lock_minutes" IS NULL OR "settings"."auto_lock_minutes" BETWEEN 1 AND 120)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`username` text NOT NULL,
	`display_name` text NOT NULL,
	`role` text NOT NULL,
	`must_change_password` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`last_login_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "users_role_check" CHECK("users"."role" IN ('ADMIN', 'EDITOR', 'VIEWER'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` ("username" COLLATE NOCASE);
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_classes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`family_id` integer NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "classes_name_length" CHECK(length("__new_classes"."name") BETWEEN 1 AND 80),
	CONSTRAINT "classes_description_length" CHECK("__new_classes"."description" IS NULL OR length("__new_classes"."description") <= 500)
);
--> statement-breakpoint
INSERT INTO `__new_classes`("id", "family_id", "name", "description", "created_at", "updated_at") SELECT "id", "family_id", "name", "description", "created_at", "updated_at" FROM `classes`;--> statement-breakpoint
DROP TABLE `classes`;--> statement-breakpoint
ALTER TABLE `__new_classes` RENAME TO `classes`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `classes_name_unique` ON `classes` ("name" COLLATE NOCASE);--> statement-breakpoint
CREATE INDEX `classes_family_id_idx` ON `classes` (`family_id`);
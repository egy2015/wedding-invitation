CREATE TABLE `admin_invitations` (
	`email` text NOT NULL,
	`invitation_id` text NOT NULL,
	PRIMARY KEY(`email`, `invitation_id`),
	FOREIGN KEY (`email`) REFERENCES `admins`(`email`) ON UPDATE cascade ON DELETE cascade,
	FOREIGN KEY (`invitation_id`) REFERENCES `invitations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `admin_invitations_invitation_idx` ON `admin_invitations` (`invitation_id`);--> statement-breakpoint
CREATE TABLE `admins` (
	`email` text PRIMARY KEY NOT NULL,
	`all_invitations` integer DEFAULT false NOT NULL,
	`can_manage_admins` integer DEFAULT false NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "admins_normalized_email" CHECK("admins"."email" = lower(trim("admins"."email")) and length("admins"."email") between 3 and 254)
);

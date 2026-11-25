ALTER TABLE `listing_drafts` ADD `kind` text;--> statement-breakpoint
ALTER TABLE `listing_drafts` ADD `shipping_channels` text DEFAULT '[]' NOT NULL;
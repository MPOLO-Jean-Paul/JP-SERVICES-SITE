ALTER TABLE "ad_campaigns" ADD COLUMN "push_status" varchar(20) DEFAULT 'not_sent' NOT NULL;
--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD COLUMN "push_provider_id" varchar(80) DEFAULT '' NOT NULL;

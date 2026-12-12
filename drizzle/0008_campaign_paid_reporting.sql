ALTER TABLE "ad_campaigns" ADD COLUMN "google_campaign_id" varchar(30) DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD COLUMN "meta_campaign_id" varchar(30) DEFAULT '' NOT NULL;

ALTER TABLE "ad_campaigns" ADD COLUMN "objective" varchar(20) DEFAULT 'traffic' NOT NULL;
--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD COLUMN "planned_budget_cents" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD COLUMN "budget_currency" varchar(3) DEFAULT 'USD' NOT NULL;
--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD COLUMN "target_countries" varchar(180) DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD COLUMN "target_cities" varchar(300) DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "ad_campaign_metrics" ADD COLUMN "conversions" integer DEFAULT 0 NOT NULL;

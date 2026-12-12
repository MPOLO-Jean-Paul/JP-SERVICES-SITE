CREATE TABLE "ad_campaign_metrics" (
 "campaign_id" bigint NOT NULL,
 "day" date NOT NULL,
 "source" varchar(24) NOT NULL,
 "views" integer DEFAULT 0 NOT NULL,
 "clicks" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ad_campaign_metrics" ADD CONSTRAINT "ad_campaign_metrics_campaign_id_ad_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."ad_campaigns"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_ad_campaign_metrics_day_source" ON "ad_campaign_metrics" USING btree ("campaign_id","day","source");

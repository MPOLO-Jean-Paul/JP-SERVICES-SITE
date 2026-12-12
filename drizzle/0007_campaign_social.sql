CREATE TABLE "ad_campaign_social" (
  "campaign_id" bigint NOT NULL,
  "channel" varchar(20) NOT NULL,
  "status" varchar(20) NOT NULL,
  "provider_id" varchar(100) DEFAULT '' NOT NULL,
  "requested_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ad_campaign_social" ADD CONSTRAINT "ad_campaign_social_campaign_id_ad_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."ad_campaigns"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_ad_campaign_social_channel" ON "ad_campaign_social" USING btree ("campaign_id","channel");

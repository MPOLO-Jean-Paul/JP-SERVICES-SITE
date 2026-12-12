CREATE TABLE "admin_mfa_challenges" (
	"id" char(64) PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"password_fingerprint" char(64) NOT NULL,
	"enrollment" text,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "admin_mfa_challenges_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "admin_recovery_codes" (
	"user_id" bigint NOT NULL,
	"fingerprint" char(64) NOT NULL,
	CONSTRAINT "admin_recovery_codes_user_id_fingerprint_pk" PRIMARY KEY("user_id","fingerprint")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "admin_totp_secret" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "admin_totp_counter" bigint;--> statement-breakpoint
ALTER TABLE "admin_mfa_challenges" ADD CONSTRAINT "admin_mfa_challenges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_recovery_codes" ADD CONSTRAINT "admin_recovery_codes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
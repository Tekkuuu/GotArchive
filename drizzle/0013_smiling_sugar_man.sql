CREATE INDEX "bauth_account_user_id_idx" ON "bauth"."account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "bauth_account_provider_account_idx" ON "bauth"."account" USING btree ("provider_id","account_id");--> statement-breakpoint
CREATE INDEX "bauth_session_user_id_idx" ON "bauth"."session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "bauth_verification_identifier_idx" ON "bauth"."verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "schedule_entry_schedule_id_idx" ON "schedule_entry" USING btree ("schedule_id");--> statement-breakpoint
CREATE INDEX "schedule_entry_date_idx" ON "schedule_entry" USING btree ("date");--> statement-breakpoint
CREATE INDEX "schedule_entry_anime_season_season_id_idx" ON "schedule_entry_anime_season" USING btree ("anime_season_id");
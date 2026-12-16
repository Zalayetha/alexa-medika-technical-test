ALTER TABLE "sales" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "sales" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS "sales_office_isolation_select" ON "sales";
--> statement-breakpoint
CREATE POLICY "sales_office_isolation_select" ON "sales"
	FOR SELECT
	USING (
		EXISTS (
			SELECT 1
			FROM "user_offices" uo
			WHERE uo."user_id" = NULLIF(current_setting('app.user_id', true), '')::uuid
				AND uo."office_id" = "sales"."office_id"
		)
	);

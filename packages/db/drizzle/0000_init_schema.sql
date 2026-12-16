CREATE TABLE "offices" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offices_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "sales" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"office_id" uuid NOT NULL,
	"product_name" text NOT NULL,
	"category" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" integer NOT NULL,
	"discount" integer DEFAULT 0 NOT NULL,
	"total" integer GENERATED ALWAYS AS (quantity * unit_price - discount) STORED NOT NULL,
	"sold_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sales_quantity_positive" CHECK ("sales"."quantity" > 0),
	CONSTRAINT "sales_unit_price_non_negative" CHECK ("sales"."unit_price" >= 0),
	CONSTRAINT "sales_discount_non_negative" CHECK ("sales"."discount" >= 0),
	CONSTRAINT "sales_total_non_negative" CHECK ("sales"."quantity" * "sales"."unit_price" - "sales"."discount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "user_offices" (
	"user_id" uuid NOT NULL,
	"office_id" uuid NOT NULL,
	CONSTRAINT "user_offices_user_id_office_id_pk" PRIMARY KEY("user_id","office_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"allow_dashboard_chart" boolean DEFAULT false NOT NULL,
	"allow_dashboard_table" boolean DEFAULT false NOT NULL,
	"allow_component_library" boolean DEFAULT false NOT NULL,
	"allow_user_management" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_office_id_offices_id_fk" FOREIGN KEY ("office_id") REFERENCES "public"."offices"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_offices" ADD CONSTRAINT "user_offices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_offices" ADD CONSTRAINT "user_offices_office_id_offices_id_fk" FOREIGN KEY ("office_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sales_office_sold_at_idx" ON "sales" USING btree ("office_id","sold_at");--> statement-breakpoint
CREATE INDEX "user_offices_office_id_idx" ON "user_offices" USING btree ("office_id");
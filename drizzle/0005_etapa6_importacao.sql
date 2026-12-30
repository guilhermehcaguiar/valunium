CREATE TABLE "categorization_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"pattern" text NOT NULL,
	"category_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "csv_layouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"date_column" text NOT NULL,
	"description_column" text NOT NULL,
	"amount_column" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"account_id" uuid NOT NULL,
	"format" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"batch_id" uuid NOT NULL,
	"date" date NOT NULL,
	"description" text NOT NULL,
	"amount" bigint NOT NULL,
	"external_id" text,
	"dedupe_hash" text NOT NULL,
	"suggested_category_id" uuid
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "dedupe_hash" text;--> statement-breakpoint
ALTER TABLE "categorization_rules" ADD CONSTRAINT "categorization_rules_category_user_fk" FOREIGN KEY ("category_id","user_id") REFERENCES "public"."categories"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_account_user_fk" FOREIGN KEY ("account_id","user_id") REFERENCES "public"."accounts"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_items" ADD CONSTRAINT "import_items_category_user_fk" FOREIGN KEY ("suggested_category_id","user_id") REFERENCES "public"."categories"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "categorization_rules_id_user_id_unique" ON "categorization_rules" USING btree ("id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "categorization_rules_user_pattern_unique" ON "categorization_rules" USING btree ("user_id","pattern");--> statement-breakpoint
CREATE UNIQUE INDEX "csv_layouts_id_user_id_unique" ON "csv_layouts" USING btree ("id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "csv_layouts_user_name_unique" ON "csv_layouts" USING btree ("user_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "import_batches_id_user_id_unique" ON "import_batches" USING btree ("id","user_id");--> statement-breakpoint
ALTER TABLE "import_items" ADD CONSTRAINT "import_items_batch_user_fk" FOREIGN KEY ("batch_id","user_id") REFERENCES "public"."import_batches"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "import_batches_user_idx" ON "import_batches" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "import_items_id_user_id_unique" ON "import_items" USING btree ("id","user_id");--> statement-breakpoint
CREATE INDEX "import_items_user_batch_idx" ON "import_items" USING btree ("user_id","batch_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transactions_user_account_external_unique" ON "transactions" USING btree ("user_id","account_id","external_id") WHERE "transactions"."external_id" is not null;--> statement-breakpoint
CREATE INDEX "transactions_user_account_dedupe_idx" ON "transactions" USING btree ("user_id","account_id","dedupe_hash");
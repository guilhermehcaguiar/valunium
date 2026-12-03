CREATE TABLE "recurrences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"account_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"kind" "category_kind" NOT NULL,
	"amount" bigint NOT NULL,
	"currency" char(3) DEFAULT 'BRL' NOT NULL,
	"description" text NOT NULL,
	"frequency" text NOT NULL,
	"interval" integer NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"materialized_until" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recurrences_amount_positive" CHECK ("recurrences"."amount" > 0),
	CONSTRAINT "recurrences_interval_positive" CHECK ("recurrences"."interval" >= 1),
	CONSTRAINT "recurrences_frequency_valid" CHECK ("recurrences"."frequency" in ('weekly', 'monthly', 'yearly'))
);
--> statement-breakpoint
CREATE TABLE "statements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"account_id" uuid NOT NULL,
	"reference_month" char(7) NOT NULL,
	"closing_date" date NOT NULL,
	"due_date" date NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "credit_limit" bigint;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "closing_day" integer;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "due_day" integer;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "statement_id" uuid;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "reference_month" char(7);--> statement-breakpoint
ALTER TABLE "recurrences" ADD CONSTRAINT "recurrences_account_user_id_fkey" FOREIGN KEY ("account_id","user_id") REFERENCES "public"."accounts"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrences" ADD CONSTRAINT "recurrences_category_user_id_fkey" FOREIGN KEY ("category_id","user_id") REFERENCES "public"."categories"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "statements" ADD CONSTRAINT "statements_account_user_id_fkey" FOREIGN KEY ("account_id","user_id") REFERENCES "public"."accounts"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "recurrences_id_user_id_unique" ON "recurrences" USING btree ("id","user_id");--> statement-breakpoint
CREATE INDEX "recurrences_user_horizon_idx" ON "recurrences" USING btree ("user_id","materialized_until");--> statement-breakpoint
CREATE UNIQUE INDEX "statements_id_user_id_unique" ON "statements" USING btree ("id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "statements_account_month_unique" ON "statements" USING btree ("account_id","reference_month");--> statement-breakpoint
CREATE INDEX "statements_user_idx" ON "statements" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_statement_user_id_fkey" FOREIGN KEY ("statement_id","user_id") REFERENCES "public"."statements"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "transactions_series_item_unique" ON "transactions" USING btree ("series_id","series_index") WHERE "transactions"."series_id" is not null;
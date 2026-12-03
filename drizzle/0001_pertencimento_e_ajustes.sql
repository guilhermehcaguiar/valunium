ALTER TYPE "public"."entry_kind" ADD VALUE 'adjustment_in';
--> statement-breakpoint
ALTER TYPE "public"."entry_kind" ADD VALUE 'adjustment_out';
--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_id_user_id_unique" ON "accounts" USING btree ("id","user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "categories_id_user_id_unique" ON "categories" USING btree ("id","user_id");
--> statement-breakpoint
ALTER TABLE "categories" DROP CONSTRAINT "categories_parent_id_categories_id_fk";
--> statement-breakpoint
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_account_id_accounts_id_fk";
--> statement-breakpoint
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_category_id_categories_id_fk";
--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_user_id_fkey" FOREIGN KEY ("parent_id","user_id") REFERENCES "public"."categories"("id","user_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_account_user_id_fkey" FOREIGN KEY ("account_id","user_id") REFERENCES "public"."accounts"("id","user_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_user_id_fkey" FOREIGN KEY ("category_id","user_id") REFERENCES "public"."categories"("id","user_id") ON DELETE restrict ON UPDATE no action;

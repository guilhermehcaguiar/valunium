CREATE TABLE "budgets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"category_id" uuid NOT NULL,
	"valid_from_month" text NOT NULL,
	"amount" bigint,
	"currency" char(3) DEFAULT 'BRL' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "budgets_amount_positive" CHECK ("budgets"."amount" is null or "budgets"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "goal_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"goal_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"currency" char(3) DEFAULT 'BRL' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_movements_amount_nonzero" CHECK ("goal_movements"."amount" <> 0)
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"target" bigint NOT NULL,
	"currency" char(3) DEFAULT 'BRL' NOT NULL,
	"deadline" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goals_target_positive" CHECK ("goals"."target" > 0)
);
--> statement-breakpoint
CREATE TABLE "notification_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"event_key" text NOT NULL,
	"type" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"channel" text DEFAULT 'in_app' NOT NULL,
	"enabled" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_preferences_enabled_valid" CHECK ("notification_preferences"."enabled" in (0, 1)),
	CONSTRAINT "notification_preferences_channel_valid" CHECK ("notification_preferences"."channel" = 'in_app')
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"event_key" text NOT NULL,
	"type" text NOT NULL,
	"channel" text DEFAULT 'in_app' NOT NULL,
	"title" text NOT NULL,
	"href" text NOT NULL,
	"priority" integer NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notifications_channel_valid" CHECK ("notifications"."channel" = 'in_app')
);
--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_category_user_id_fkey" FOREIGN KEY ("category_id","user_id") REFERENCES "public"."categories"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "budgets_id_user_id_unique" ON "budgets" USING btree ("id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "budgets_user_category_month_unique" ON "budgets" USING btree ("user_id","category_id","valid_from_month");--> statement-breakpoint
CREATE UNIQUE INDEX "goal_movements_id_user_id_unique" ON "goal_movements" USING btree ("id","user_id");--> statement-breakpoint
CREATE INDEX "goal_movements_user_goal_idx" ON "goal_movements" USING btree ("user_id","goal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "goals_id_user_id_unique" ON "goals" USING btree ("id","user_id");--> statement-breakpoint
ALTER TABLE "goal_movements" ADD CONSTRAINT "goal_movements_goal_user_id_fkey" FOREIGN KEY ("goal_id","user_id") REFERENCES "public"."goals"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "goals_user_idx" ON "goals" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "notification_events_id_user_id_unique" ON "notification_events" USING btree ("id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "notification_events_user_key_unique" ON "notification_events" USING btree ("user_id","event_key");--> statement-breakpoint
CREATE UNIQUE INDEX "notification_preferences_id_user_id_unique" ON "notification_preferences" USING btree ("id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "notification_preferences_user_type_channel_unique" ON "notification_preferences" USING btree ("user_id","type","channel");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_id_user_id_unique" ON "notifications" USING btree ("id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_user_event_channel_unique" ON "notifications" USING btree ("user_id","event_key","channel");--> statement-breakpoint
CREATE INDEX "notifications_user_read_idx" ON "notifications" USING btree ("user_id","read_at");
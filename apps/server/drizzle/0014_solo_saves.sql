CREATE TABLE "solo_saves" (
	"user_id" uuid NOT NULL,
	"game_id" text NOT NULL,
	"data" json NOT NULL,
	"score" integer NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	CONSTRAINT "solo_saves_user_id_game_id_pk" PRIMARY KEY("user_id","game_id")
);
--> statement-breakpoint
ALTER TABLE "solo_saves" ADD CONSTRAINT "solo_saves_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
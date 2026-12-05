-- Prototype classification starts clean; never silently discard feedback.
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM feedback_post) THEN
  RAISE EXCEPTION 'Feedback classification requires an empty prototype database. Explicitly reset prototype application data before migrating.';
 END IF;
END $$;
--> statement-breakpoint
DELETE FROM feedback_tag;
--> statement-breakpoint
ALTER TABLE "feedback_tag" DROP CONSTRAINT "feedback_tag_name_valid";--> statement-breakpoint
ALTER TABLE "feedback_post" ADD COLUMN "classification" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback_tag" ADD COLUMN "description" text NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback_tag" ADD COLUMN "group" text NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback_tag" ADD COLUMN "template_key" text NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback_tag" ADD COLUMN "template_version" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback_tag" ADD CONSTRAINT "feedback_tag_name_valid" CHECK (char_length(btrim("feedback_tag"."name")) between 1 and 40 and char_length("feedback_tag"."name") <= 40);
--> statement-breakpoint
INSERT INTO feedback_tag (id,name,icon,description,"group",template_key,template_version) VALUES
('10000000-0000-4000-8000-000000000001','Classes and builds','🧙','Feedback about classes and builds.','character','classes',1),
('10000000-0000-4000-8000-000000000002','Spells and abilities','🪄','Feedback about spells and abilities.','character','abilities',1),
('10000000-0000-4000-8000-000000000003','Items and equipment','🏹','Feedback about items and equipment.','character','items',1),
('10000000-0000-4000-8000-000000000004','Zones, NPCs, and encounters','🗺️','Feedback about zones, npcs, and encounters.','world','encounters',1),
('10000000-0000-4000-8000-000000000005','Quests and other content','📜','Feedback about quests and other content.','world','quests',1),
('10000000-0000-4000-8000-000000000006','Progression and rewards','📈','Feedback about progression and rewards.','world','progression',1),
('10000000-0000-4000-8000-000000000007','Crafting, trading, and economy','🛠️','Feedback about crafting, trading, and economy.','world','economy',1),
('10000000-0000-4000-8000-000000000008','Social and group play','👥','Feedback about social and group play.','world','social',1),
('10000000-0000-4000-8000-000000000009','Events','🎉','Feedback about events.','world','events',1),
('10000000-0000-4000-8000-000000000010','Interface and controls','💻','Feedback about interface and controls.','experience','interface',1),
('10000000-0000-4000-8000-000000000011','Accessibility','♿','Feedback about accessibility.','experience','accessibility',1),
('10000000-0000-4000-8000-000000000012','Performance and stability','⚡','Feedback about performance and stability.','experience','performance',1),
('10000000-0000-4000-8000-000000000013','Art, audio, and world presentation','🎨','Feedback about art, audio, and world presentation.','experience','presentation',1),
('10000000-0000-4000-8000-000000000014','General game feedback','🎮','Feedback about general game feedback.','experience','none',1),
('10000000-0000-4000-8000-000000000015','Communication and community relations','💬','Feedback about communication and community relations.','services','communication',1),
('10000000-0000-4000-8000-000000000016','Pricing, shop, and value','🛍️','Feedback about pricing, shop, and value.','services','pricing',1),
('10000000-0000-4000-8000-000000000017','Customer service','🤝','Feedback about customer service.','services','service',1),
('10000000-0000-4000-8000-000000000018','Fair play and enforcement','⚖️','Feedback about fair play and enforcement.','services','enforcement',1);

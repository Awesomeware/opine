-- Discard retired prototype fields atomically, including archived posts.
DO $$
BEGIN
  -- Drain readers/writers before altering post constraints and topic assignments.
  LOCK TABLE feedback_post, feedback_post_tag IN ACCESS EXCLUSIVE MODE;

  ALTER TABLE "feedback_post" DROP CONSTRAINT "feedback_post_improvement_valid";
  ALTER TABLE "feedback_post" DROP CONSTRAINT "feedback_post_classification_required";
  ALTER TABLE "feedback_post" DROP COLUMN "desired_improvement";

  UPDATE feedback_post
  SET classification = jsonb_set(classification - 'relatedTopicIds', '{details}',
    (SELECT coalesce(jsonb_object_agg(detail.key, detail.value), '{}'::jsonb)
     FROM jsonb_each(classification->'details') AS detail
     WHERE detail.key = ANY(CASE classification->>'templateKey'
       WHEN 'classes' THEN ARRAY['classes']
       WHEN 'abilities' THEN ARRAY['names', 'classes']
       WHEN 'items' THEN ARRAY['names', 'classes']
       WHEN 'encounters' THEN ARRAY['zone', 'names']
       WHEN 'quests' THEN ARRAY['names', 'zone']
       WHEN 'economy' THEN ARRAY['names']
       WHEN 'events' THEN ARRAY['names']
       WHEN 'interface' THEN ARRAY['feature']
       WHEN 'accessibility' THEN ARRAY['feature']
       WHEN 'presentation' THEN ARRAY['names']
       WHEN 'communication' THEN ARRAY['reference']
       WHEN 'pricing' THEN ARRAY['product']
       WHEN 'enforcement' THEN ARRAY['reference']
       ELSE ARRAY[]::text[]
     END)));

  DELETE FROM feedback_post_tag AS assignment
  USING feedback_post AS post
  WHERE assignment.post_id = post.id
    AND assignment.tag_id::text <> post.classification->>'primaryTopicId';

  ALTER TABLE "feedback_post" ADD CONSTRAINT "feedback_post_classification_required" CHECK (coalesce(
      jsonb_typeof("feedback_post"."classification") = 'object'
      and jsonb_typeof("feedback_post"."classification"->'primaryTopicId') = 'string'
      and ("feedback_post"."classification"->>'primaryTopicId') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and ("feedback_post"."classification"->>'intent') in ('adjust', 'suggest', 'broken', 'experience', 'question', 'praise')
      and not ("feedback_post"."classification" ? 'relatedTopicIds')
      and jsonb_typeof("feedback_post"."classification"->'templateKey') = 'string'
      and char_length("feedback_post"."classification"->>'templateKey') > 0
      and jsonb_typeof("feedback_post"."classification"->'templateVersion') = 'number'
      and ("feedback_post"."classification"->>'templateVersion') ~ '^[1-9][0-9]*$'
      and jsonb_typeof("feedback_post"."classification"->'details') = 'object', false));
END $$;

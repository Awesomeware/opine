-- Convert every post, including archived posts, before retiring the mutable catalog.
DO $$
DECLARE
  topics constant jsonb := '{
  "10000000-0000-4000-8000-000000000002": {
    "topic": "abilities",
    "template": "abilities",
    "fields": [
      "names",
      "classes"
    ]
  },
  "10000000-0000-4000-8000-000000000003": {
    "topic": "items",
    "template": "items",
    "fields": [
      "names",
      "classes"
    ]
  },
  "10000000-0000-4000-8000-000000000004": {
    "topic": "encounters",
    "template": "encounters",
    "fields": [
      "names",
      "zone"
    ]
  },
  "10000000-0000-4000-8000-000000000005": {
    "topic": "quests",
    "template": "quests",
    "fields": [
      "names",
      "zone"
    ]
  },
  "10000000-0000-4000-8000-000000000006": {
    "topic": "progression",
    "template": "progression",
    "fields": []
  },
  "10000000-0000-4000-8000-000000000007": {
    "topic": "economy",
    "template": "economy",
    "fields": [
      "names"
    ]
  },
  "10000000-0000-4000-8000-000000000008": {
    "topic": "social",
    "template": "social",
    "fields": []
  },
  "10000000-0000-4000-8000-000000000009": {
    "topic": "events",
    "template": "events",
    "fields": [
      "names"
    ]
  },
  "10000000-0000-4000-8000-000000000010": {
    "topic": "interface",
    "template": "interface",
    "fields": [
      "feature"
    ]
  },
  "10000000-0000-4000-8000-000000000011": {
    "topic": "accessibility",
    "template": "accessibility",
    "fields": [
      "feature"
    ]
  },
  "10000000-0000-4000-8000-000000000012": {
    "topic": "performance",
    "template": "performance",
    "fields": []
  },
  "10000000-0000-4000-8000-000000000013": {
    "topic": "presentation",
    "template": "presentation",
    "fields": [
      "names"
    ]
  },
  "10000000-0000-4000-8000-000000000014": {
    "topic": "general",
    "template": "none",
    "fields": []
  },
  "10000000-0000-4000-8000-000000000015": {
    "topic": "communication",
    "template": "communication",
    "fields": [
      "reference"
    ]
  },
  "10000000-0000-4000-8000-000000000016": {
    "topic": "pricing",
    "template": "pricing",
    "fields": [
      "product"
    ]
  },
  "10000000-0000-4000-8000-000000000017": {
    "topic": "service",
    "template": "service",
    "fields": []
  },
  "10000000-0000-4000-8000-000000000018": {
    "topic": "enforcement",
    "template": "enforcement",
    "fields": [
      "reference"
    ]
  }
}'::jsonb;
  incompatible_posts text;
BEGIN
  LOCK TABLE feedback_post, feedback_tag, feedback_post_tag, event_log IN ACCESS EXCLUSIVE MODE;

  SELECT string_agg(format('%s (topic %s, template %s v%s)', public_id,
    classification->>'primaryTopicId', classification->>'templateKey',
    classification->>'templateVersion'), ', ' ORDER BY public_id)
  INTO incompatible_posts
  FROM feedback_post
  WHERE topics->(classification->>'primaryTopicId') IS NULL
     OR classification->>'templateKey' IS DISTINCT FROM
        topics->(classification->>'primaryTopicId')->>'template'
     OR classification->'templateVersion' IS DISTINCT FROM '1'::jsonb;

  IF incompatible_posts IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot migrate game packages: unsupported topic or template on posts: %', incompatible_posts
      USING HINT = 'Resolve these post classifications explicitly before retrying; no data was changed.';
  END IF;

  ALTER TABLE feedback_post DROP CONSTRAINT feedback_post_classification_required;

  UPDATE feedback_post
  SET classification = jsonb_build_object(
    'gameId', 'eqlegends',
    'topicId', topics->(classification->>'primaryTopicId')->>'topic',
    'intent', classification->'intent',
    'details', (
      SELECT coalesce(jsonb_object_agg(detail.key, detail.value), '{}'::jsonb)
      FROM jsonb_each(classification->'details') AS detail
      WHERE topics->(classification->>'primaryTopicId')->'fields' ? detail.key
    )
  );

  -- Only retired topic-administration events are removed; all other history remains.
  DELETE FROM event_log WHERE event_type IN ('tag.created', 'tag.updated');
  DROP TABLE feedback_post_tag;
  DROP TABLE feedback_tag;
  CREATE INDEX feedback_post_topic_idx ON feedback_post ((classification->>'topicId'));

ALTER TABLE "feedback_post" ADD CONSTRAINT "feedback_post_classification_required" CHECK (coalesce(
      jsonb_typeof("feedback_post"."classification") = 'object'
      and ("feedback_post"."classification" - array['gameId', 'topicId', 'intent', 'details']) = '{}'::jsonb
      and jsonb_typeof("feedback_post"."classification"->'gameId') = 'string'
      and ("feedback_post"."classification"->>'gameId') ~ '^[a-z][a-z0-9]*(-[a-z0-9]+)*$'
      and jsonb_typeof("feedback_post"."classification"->'topicId') = 'string'
      and ("feedback_post"."classification"->>'topicId') ~ '^[a-z][a-z0-9]*(-[a-z0-9]+)*$'
      and ("feedback_post"."classification"->>'intent') in ('adjust', 'suggest', 'broken', 'experience', 'question', 'praise')
      and jsonb_typeof("feedback_post"."classification"->'details') = 'object', false));
END $$;

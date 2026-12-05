ALTER TABLE "feedback_post" ADD CONSTRAINT "feedback_post_classification_required" CHECK (coalesce(
      jsonb_typeof("feedback_post"."classification") = 'object'
      and jsonb_typeof("feedback_post"."classification"->'primaryTopicId') = 'string'
      and ("feedback_post"."classification"->>'primaryTopicId') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and ("feedback_post"."classification"->>'intent') in ('adjust', 'suggest', 'broken', 'experience', 'question', 'praise')
      and jsonb_typeof("feedback_post"."classification"->'relatedTopicIds') = 'array'
      and jsonb_array_length("feedback_post"."classification"->'relatedTopicIds') <= 2
      and jsonb_typeof("feedback_post"."classification"->'templateKey') = 'string'
      and char_length("feedback_post"."classification"->>'templateKey') > 0
      and jsonb_typeof("feedback_post"."classification"->'templateVersion') = 'number'
      and ("feedback_post"."classification"->>'templateVersion') ~ '^[1-9][0-9]*$'
      and jsonb_typeof("feedback_post"."classification"->'details') = 'object', false));
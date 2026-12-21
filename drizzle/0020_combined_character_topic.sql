-- Keep the entire data transformation atomic, including when exercised independently.
DO $$
DECLARE
  classes_id constant uuid := '10000000-0000-4000-8000-000000000001';
  abilities_id constant uuid := '10000000-0000-4000-8000-000000000002';
BEGIN
  -- Drain even creators' initial post reads before locking their catalog rows.
  -- A weaker post lock can deadlock with a creator upgrading its read to an insert.
  LOCK TABLE feedback_post, feedback_tag, feedback_post_tag IN ACCESS EXCLUSIVE MODE;

  UPDATE feedback_tag
  SET name = 'Classes, builds, spells and abilities',
      description = 'Feedback about classes, builds, spells and abilities.',
      template_key = 'abilities',
      template_version = 1,
      version = version + 1
  WHERE id = abilities_id;

  -- The explicit reset command clears the catalog before applying pending migrations.
  INSERT INTO feedback_tag (id, name, icon, description, "group", template_key, template_version)
  SELECT abilities_id, 'Classes, builds, spells and abilities', '🪄',
    'Feedback about classes, builds, spells and abilities.', 'character', 'abilities', 1
  WHERE NOT EXISTS (SELECT 1 FROM feedback_tag WHERE id = abilities_id);

  UPDATE feedback_post
  SET classification = jsonb_set(
    jsonb_set(
      CASE
        WHEN classification->>'primaryTopicId' = classes_id::text
          AND classification->>'templateKey' = 'classes'
          AND classification->>'templateVersion' = '1'
        THEN jsonb_set(classification, '{templateKey}', '"abilities"'::jsonb)
        ELSE classification
      END,
      '{primaryTopicId}',
      to_jsonb(CASE WHEN classification->>'primaryTopicId' = classes_id::text
        THEN abilities_id::text ELSE classification->>'primaryTopicId' END)
    ),
    '{relatedTopicIds}',
    (SELECT coalesce(jsonb_agg(topic_id ORDER BY topic_id), '[]'::jsonb)
     FROM (
       SELECT DISTINCT CASE WHEN value = classes_id::text
         THEN abilities_id::text ELSE value END AS topic_id
       FROM jsonb_array_elements_text(classification->'relatedTopicIds')
     ) related
     WHERE topic_id <> CASE WHEN classification->>'primaryTopicId' = classes_id::text
       THEN abilities_id::text ELSE classification->>'primaryTopicId' END)
  )
  WHERE classification->>'primaryTopicId' = classes_id::text
     OR classification->'relatedTopicIds' ? classes_id::text;

  INSERT INTO feedback_post_tag (post_id, tag_id)
  SELECT post_id, abilities_id FROM feedback_post_tag WHERE tag_id = classes_id
  ON CONFLICT DO NOTHING;

  DELETE FROM feedback_post_tag WHERE tag_id = classes_id;
  DELETE FROM feedback_tag WHERE id = classes_id;
END $$;

-- Remove the retired field without marking author content as edited.
UPDATE "feedback_post"
SET "classification" = "classification" #- '{details,playContext}'
WHERE "classification"->>'templateKey' = 'classes'
  AND "classification"->'details' ? 'playContext';

UPDATE "ad_set" s
SET "status" = 'PAUSED'
FROM "campaign" c
WHERE c."id" = s."campaign_id"
  AND c."channel" = 'META'
  AND s."status" IN ('ACTIVE', 'LEARNING')
  AND NOT EXISTS (
    SELECT 1 FROM "ad" a WHERE a."ad_set_id" = s."id" AND a."status" IN ('ACTIVE', 'LEARNING')
  );

UPDATE "campaign" c
SET "status" = 'PAUSED'
WHERE c."channel" = 'META'
  AND c."status" IN ('ACTIVE', 'LEARNING')
  AND NOT EXISTS (
    SELECT 1 FROM "ad_set" s WHERE s."campaign_id" = c."id" AND s."status" IN ('ACTIVE', 'LEARNING')
  );

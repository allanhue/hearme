-- Pilot usage statistics for the thesis. DESCRIPTIVE ONLY: counts and averages, no usernames, no text.
-- Run all blocks with: python thesis\pilot_stats.py   (or paste one block at a time into the Neon SQL editor)
-- The benchmark user (zz_bench_*) created by functional_tests.py is excluded from every block.

-- name: 1_accounts_by_role | counts: n
SELECT role, COUNT(*) AS n
FROM users
WHERE username NOT LIKE 'zz\_bench\_%'
GROUP BY role
ORDER BY role;

-- name: 2_youth_by_age_band | counts: n, active, with_guardian_consent
SELECT age_band,
       COUNT(*) AS n,
       COUNT(*) FILTER (WHERE is_active) AS active,
       COUNT(*) FILTER (WHERE guardian_consent) AS with_guardian_consent
FROM users
WHERE role = 'youth' AND username NOT LIKE 'zz\_bench\_%'
GROUP BY age_band
ORDER BY age_band;

-- name: 3_content_volume | counts: n
WITH youth AS (
  SELECT id FROM users WHERE role = 'youth' AND username NOT LIKE 'zz\_bench\_%'
)
SELECT item, n FROM (
  SELECT 1 AS ord, 'posts (original)' AS item, COUNT(*) AS n FROM posts
    WHERE user_id IN (SELECT id FROM youth) AND repost_of_id IS NULL
  UNION ALL SELECT 2, 'reposts', COUNT(*) FROM posts
    WHERE user_id IN (SELECT id FROM youth) AND repost_of_id IS NOT NULL
  UNION ALL SELECT 3, 'comments', COUNT(*) FROM comments
    WHERE user_id IN (SELECT id FROM youth)
  UNION ALL SELECT 4, 'post upvotes given', COUNT(*) FROM post_votes
    WHERE user_id IN (SELECT id FROM youth)
  UNION ALL SELECT 5, 'comment upvotes given', COUNT(*) FROM comment_votes
    WHERE user_id IN (SELECT id FROM youth)
  UNION ALL SELECT 6, 'user follows', COUNT(*) FROM follow_users
    WHERE follower_id IN (SELECT id FROM youth)
  UNION ALL SELECT 7, 'group follows', COUNT(*) FROM follow_groups
    WHERE user_id IN (SELECT id FROM youth)
  UNION ALL SELECT 8, 'journal entries (private drafts)', COUNT(*) FROM journal_entries
    WHERE user_id IN (SELECT id FROM youth) AND posted_post_id IS NULL
  UNION ALL SELECT 9, 'journal entries published as posts', COUNT(*) FROM journal_entries
    WHERE user_id IN (SELECT id FROM youth) AND posted_post_id IS NOT NULL
  UNION ALL SELECT 10, 'check-ins', COUNT(*) FROM checkins
    WHERE user_id IN (SELECT id FROM youth)
) t
ORDER BY ord;

-- name: 4_keyword_safety_net_flags | counts: analysed, flagged
-- flagged = the keyword rules raised distress_flag (a crisis phrase, or 3+ negative words).
-- This is NOT a measure of distress. Published journal entries are excluded to avoid double counting.
WITH youth AS (
  SELECT id FROM users WHERE role = 'youth' AND username NOT LIKE 'zz\_bench\_%'
),
items AS (
  SELECT 'post' AS source, analysis FROM posts
    WHERE user_id IN (SELECT id FROM youth) AND analysis IS NOT NULL
  UNION ALL
  SELECT 'comment', analysis FROM comments
    WHERE user_id IN (SELECT id FROM youth) AND analysis IS NOT NULL
  UNION ALL
  SELECT 'journal (private)', analysis FROM journal_entries
    WHERE user_id IN (SELECT id FROM youth) AND posted_post_id IS NULL AND analysis IS NOT NULL
  UNION ALL
  SELECT 'check-in', analysis FROM checkins
    WHERE user_id IN (SELECT id FROM youth) AND analysis IS NOT NULL
)
SELECT source,
       COUNT(*) AS analysed,
       COUNT(*) FILTER (WHERE CAST(analysis->>'distress_flag' AS boolean)) AS flagged,
       ROUND(100.0 * COUNT(*) FILTER (WHERE CAST(analysis->>'distress_flag' AS boolean)) / COUNT(*), 1) AS pct_flagged
FROM items
GROUP BY source
ORDER BY source;

-- name: 5_sentiment_by_language | counts: n
WITH youth AS (
  SELECT id FROM users WHERE role = 'youth' AND username NOT LIKE 'zz\_bench\_%'
),
items AS (
  SELECT analysis FROM posts WHERE user_id IN (SELECT id FROM youth) AND analysis IS NOT NULL
  UNION ALL
  SELECT analysis FROM comments WHERE user_id IN (SELECT id FROM youth) AND analysis IS NOT NULL
  UNION ALL
  SELECT analysis FROM journal_entries
    WHERE user_id IN (SELECT id FROM youth) AND posted_post_id IS NULL AND analysis IS NOT NULL
  UNION ALL
  SELECT analysis FROM checkins WHERE user_id IN (SELECT id FROM youth) AND analysis IS NOT NULL
)
SELECT analysis->>'lang' AS lang, analysis->>'sentiment' AS sentiment, COUNT(*) AS n
FROM items
GROUP BY 1, 2
ORDER BY 1, 2;

-- name: 6_entries_scored_by_trained_model | counts: n
-- How many stored entries carry a trained-model score (only entries written while ENABLE_MODEL=1).
WITH youth AS (
  SELECT id FROM users WHERE role = 'youth' AND username NOT LIKE 'zz\_bench\_%'
),
items AS (
  SELECT analysis FROM posts WHERE user_id IN (SELECT id FROM youth) AND analysis IS NOT NULL
  UNION ALL
  SELECT analysis FROM comments WHERE user_id IN (SELECT id FROM youth) AND analysis IS NOT NULL
  UNION ALL
  SELECT analysis FROM journal_entries
    WHERE user_id IN (SELECT id FROM youth) AND posted_post_id IS NULL AND analysis IS NOT NULL
)
SELECT COUNT(*) AS n_analysed,
       COUNT(*) FILTER (WHERE analysis->>'model_run' IS NOT NULL) AS n_model_scored,
       COUNT(*) FILTER (WHERE CAST(analysis->>'model_negative' AS boolean)) AS n_model_negative
FROM items;

-- name: 7_contributions_per_user | counts: users, users_with_none
-- Contributions = posts + comments.
WITH youth AS (
  SELECT id FROM users WHERE role = 'youth' AND username NOT LIKE 'zz\_bench\_%'
),
per_user AS (
  SELECT y.id,
         (SELECT COUNT(*) FROM posts p WHERE p.user_id = y.id)
       + (SELECT COUNT(*) FROM comments c WHERE c.user_id = y.id) AS contributions
  FROM youth y
)
SELECT COUNT(*) AS users,
       ROUND(AVG(contributions), 1) AS mean,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY contributions) AS median,
       MAX(contributions) AS max,
       COUNT(*) FILTER (WHERE contributions = 0) AS users_with_none
FROM per_user;

-- name: 8_time_of_day_nairobi | counts: n
WITH youth AS (
  SELECT id FROM users WHERE role = 'youth' AND username NOT LIKE 'zz\_bench\_%'
),
stamps AS (
  SELECT created_at FROM posts WHERE user_id IN (SELECT id FROM youth)
  UNION ALL
  SELECT created_at FROM comments WHERE user_id IN (SELECT id FROM youth)
  UNION ALL
  SELECT created_at FROM journal_entries WHERE user_id IN (SELECT id FROM youth)
)
SELECT CASE
         WHEN h BETWEEN 0 AND 4 THEN 'late night (00:00-04:59)'
         WHEN h BETWEEN 5 AND 11 THEN 'morning (05:00-11:59)'
         WHEN h BETWEEN 12 AND 17 THEN 'afternoon (12:00-17:59)'
         ELSE 'evening (18:00-23:59)'
       END AS period,
       COUNT(*) AS n
FROM (SELECT EXTRACT(HOUR FROM created_at AT TIME ZONE 'Africa/Nairobi') AS h FROM stamps) s
GROUP BY 1
ORDER BY MIN(h);

-- name: 9_engagement | counts: posts
WITH youth AS (
  SELECT id FROM users WHERE role = 'youth' AND username NOT LIKE 'zz\_bench\_%'
),
original AS (
  SELECT id FROM posts WHERE repost_of_id IS NULL AND user_id IN (SELECT id FROM youth)
)
SELECT (SELECT COUNT(*) FROM original) AS posts,
       ROUND(CAST((SELECT COUNT(*) FROM comments WHERE post_id IN (SELECT id FROM original)) AS numeric)
             / NULLIF((SELECT COUNT(*) FROM original), 0), 2) AS comments_per_post,
       ROUND(CAST((SELECT COUNT(*) FROM post_votes WHERE post_id IN (SELECT id FROM original)) AS numeric)
             / NULLIF((SELECT COUNT(*) FROM original), 0), 2) AS upvotes_per_post;

-- name: 10_moderation | counts: n
SELECT 'reports filed' AS item, COUNT(*) AS n FROM reports
UNION ALL SELECT 'posts auto-hidden', COUNT(*) FROM posts WHERE is_hidden
UNION ALL SELECT 'comments auto-hidden', COUNT(*) FROM comments WHERE is_hidden;

-- name: 11_pilot_period | counts:
WITH youth AS (
  SELECT id FROM users WHERE role = 'youth' AND username NOT LIKE 'zz\_bench\_%'
),
activity AS (
  SELECT created_at FROM posts WHERE user_id IN (SELECT id FROM youth)
  UNION ALL
  SELECT created_at FROM comments WHERE user_id IN (SELECT id FROM youth)
  UNION ALL
  SELECT created_at FROM journal_entries WHERE user_id IN (SELECT id FROM youth)
)
SELECT MIN(CAST(created_at AT TIME ZONE 'Africa/Nairobi' AS date)) AS first_activity,
       MAX(CAST(created_at AT TIME ZONE 'Africa/Nairobi' AS date)) AS last_activity,
       COUNT(DISTINCT CAST(created_at AT TIME ZONE 'Africa/Nairobi' AS date)) AS active_days
FROM activity;
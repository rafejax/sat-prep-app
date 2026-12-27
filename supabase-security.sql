-- SATisfied security update. Run once in the Supabase SQL Editor, after the new website is live.
-- Nothing here deletes any scores or accounts.

-- Only the website's server may add scores
DROP POLICY IF EXISTS "Anyone can insert scores" ON leaderboard;

-- Users may no longer edit their own profile row (it holds subscription status and free access)
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

-- One score per player, per board, per day (applies to scores from December 28, 2026 on)
CREATE UNIQUE INDEX IF NOT EXISTS leaderboard_one_per_day
  ON leaderboard (user_id, mode, date)
  WHERE user_id IS NOT NULL AND date > DATE '2026-12-27';

-- Check 1: the only rules listed should be the two "read" rules (cmd = SELECT)
SELECT tablename, policyname, cmd FROM pg_policies WHERE schemaname = 'public';

-- Check 2: accounts with access but no Stripe customer, or with free access. Do you recognise them all?
SELECT id, display_name, subscription_status, free_access FROM profiles
WHERE free_access OR (subscription_status IN ('active', 'trialing') AND stripe_customer_id IS NULL);

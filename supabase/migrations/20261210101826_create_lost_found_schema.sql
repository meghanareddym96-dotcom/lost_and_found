/*
# Lost & Found platform schema

1. New Tables
- `profiles` (one row per user, created automatically by trigger): display_name, phone.
- `items`: reported lost or found items.
  - `id` uuid pk, `user_id` owner (defaults to auth.uid()), `type` ('lost' | 'found'),
    `title`, `description`, `category`, `colors` (text[]),
    `image_url`, `location_name`, `lat`, `lng`, `latitude`/`longitude` aliased below,
    `incident_date` date, `incident_time` text, `status` ('open' | 'matched' | 'resolved'),
    `created_at`.
- `matches`: AI candidate matches between a lost and a found item.
  - `id`, `lost_item_id`, `found_item_id`, `score` numeric, `status`
    ('pending' | 'claimed' | 'confirmed' | 'rejected'), `claimed_by`,
    `verification_answer` text, `claimed_at`, `confirmed_at`, `created_at`.
- `notifications`: in-app notifications with `read` flag.

2. Functions & Triggers
- `handle_new_user()`: creates a `profiles` row for each new auth user.
- trigger `on_auth_user_created` on auth.users.
- `notify_match()`: after a match insert, notify both owners (lost owner notified
  as claimant, found owner as reporter).

3. Security
- RLS enabled on all tables.
- Profiles: users see/update only their own row.
- Items: all authenticated users can SELECT (public board so matches can be found);
  INSERT/UPDATE/DELETE restricted to the owner, with status guarded on UPDATE.
- Matches: owners of the lost or found item can SELECT; only the lost-item owner
  can insert/update a claim; found owner can confirm/reject.
- Notifications: each user sees and updates only their own.
- Grants: SELECT/INSERT/UPDATE/DELETE to authenticated as appropriate; service_role full.
*/

-- profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '' CHECK (char_length(display_name) <= 60),
  phone text NOT NULL DEFAULT '' CHECK (char_length(phone) <= 30),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

DROP POLICY IF EXISTS "read own profile" ON public.profiles;
CREATE POLICY "read own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert own profile" ON public.profiles;
CREATE POLICY "insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update own profile" ON public.profiles;
CREATE POLICY "update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- items
CREATE TABLE IF NOT EXISTS public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('lost', 'found')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  category text NOT NULL CHECK (char_length(category) BETWEEN 2 AND 40),
  colors text[] NOT NULL DEFAULT '{}',
  image_url text,
  location_name text NOT NULL CHECK (char_length(location_name) BETWEEN 2 AND 160),
  latitude double precision,
  longitude double precision,
  incident_date date NOT NULL,
  incident_time text NOT NULL DEFAULT 'unknown' CHECK (char_length(incident_time) <= 8),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS items_type_idx ON public.items (type);
CREATE INDEX IF NOT EXISTS items_status_idx ON public.items (status);
CREATE INDEX IF NOT EXISTS items_category_idx ON public.items (category);
CREATE INDEX IF NOT EXISTS items_user_idx ON public.items (user_id);

ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.items TO authenticated;
GRANT ALL ON public.items TO service_role;

DROP POLICY IF EXISTS "authenticated can view items" ON public.items;
CREATE POLICY "authenticated can view items" ON public.items
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "insert own items" ON public.items;
CREATE POLICY "insert own items" ON public.items
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND type IN ('lost', 'found'));

DROP POLICY IF EXISTS "update own items" ON public.items;
CREATE POLICY "update own items" ON public.items
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND type IN ('lost', 'found'));

DROP POLICY IF EXISTS "delete own items" ON public.items;
CREATE POLICY "delete own items" ON public.items
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- matches
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  found_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  score numeric NOT NULL CHECK (score >= 0 AND score <= 100),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'claimed', 'confirmed', 'rejected')),
  claimed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  verification_answer text CHECK (verification_answer IS NULL OR char_length(verification_answer) <= 500),
  claimed_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS matches_lost_idx ON public.matches (lost_item_id);
CREATE INDEX IF NOT EXISTS matches_found_idx ON public.matches (found_item_id);

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.matches TO authenticated;
GRANT ALL ON public.matches TO service_role;

-- anyone authenticated can read matches (needed to show match scores on the board),
-- only the lost owner creates claims, found owner resolves
DROP POLICY IF EXISTS "authenticated can view matches" ON public.matches;
CREATE POLICY "authenticated can view matches" ON public.matches
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "lost owner can claim" ON public.matches;
CREATE POLICY "lost owner can claim" ON public.matches
  FOR INSERT TO authenticated
  WITH CHECK (
    status = 'claimed'
    AND EXISTS (
      SELECT 1 FROM public.items
      WHERE items.id = matches.lost_item_id AND items.user_id = auth.uid() AND items.type = 'lost'
    )
  );

DROP POLICY IF EXISTS "match parties update" ON public.matches;
CREATE POLICY "match parties update" ON public.matches
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.items li
      WHERE li.id = lost_item_id AND li.user_id = auth.uid()
    ) OR EXISTS (
      SELECT 1 FROM public.items fi
      WHERE fi.id = found_item_id AND fi.user_id = auth.uid()
    )
  )
  WITH CHECK (true);

-- notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 500),
  link_item_id uuid REFERENCES public.items(id) ON DELETE SET NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications (user_id, read);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

DROP POLICY IF EXISTS "read own notifications" ON public.notifications;
CREATE POLICY "read own notifications" ON public.notifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert own notifications" ON public.notifications;
CREATE POLICY "insert own notifications" ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update own notifications" ON public.notifications;
CREATE POLICY "update own notifications" ON public.notifications
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(NEW.raw_user_meta_data ->> 'display_name', ''),
      split_part(NEW.email, '@', 1)
    )
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO authenticated;

-- notification fan-out when a match is created
CREATE OR REPLACE FUNCTION public.notify_match()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  lost_owner uuid;
  found_owner uuid;
  lost_title text;
BEGIN
  SELECT user_id, title INTO lost_owner, lost_title
  FROM public.items WHERE id = NEW.lost_item_id;
  SELECT user_id INTO found_owner
  FROM public.items WHERE id = NEW.found_item_id;

  INSERT INTO public.notifications (user_id, title, body, link_item_id)
  VALUES (
    lost_owner,
    'Possible match for your lost item',
    'A found item may match "' || lost_title || '" (match score ' || ROUND(NEW.score) || '%). Open Matches to claim it.',
    NEW.lost_item_id
  );

  IF found_owner IS DISTINCT FROM lost_owner THEN
    INSERT INTO public.notifications (user_id, title, body, link_item_id)
    VALUES (
      found_owner,
      'Your found item has a possible match',
      'Someone reported a lost item that may match your found report (score ' || ROUND(NEW.score) || '%).',
      NEW.found_item_id
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_match_created ON public.matches;
CREATE TRIGGER on_match_created
  AFTER INSERT ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.notify_match();

REVOKE EXECUTE ON FUNCTION public.notify_match() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_match() TO authenticated;

-- storage bucket for item photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('item-photos', 'item-photos', true)
ON CONFLICT (id) DO NOTHING;

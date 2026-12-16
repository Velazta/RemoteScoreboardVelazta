-- Migration: Support dynamic scoring elements (counters & extra teams) in custom_elements
-- Safe to run multiple times (idempotent).

-- 1. Ensure color column supports full JSON gradient & drop-shadow configs
ALTER TABLE public.custom_elements
  ALTER COLUMN color TYPE text;

-- 2. Add structured metadata column for labels, min/max counter bounds, showLabel, groupId, accentColor
ALTER TABLE public.custom_elements
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 3. Drop any legacy CHECK constraint restricting custom_elements.type to ('text', 'image')
DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'custom_elements'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%type%'
  LOOP
    EXECUTE format('ALTER TABLE public.custom_elements DROP CONSTRAINT IF EXISTS %I', constraint_name);
  END LOOP;
END $$;

-- 4. Add updated CHECK constraint supporting text, image, counter, extra_team_name, extra_team_score
ALTER TABLE public.custom_elements
  ADD CONSTRAINT custom_elements_type_check
  CHECK (type IN ('text', 'image', 'counter', 'extra_team_name', 'extra_team_score'));

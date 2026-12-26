-- December maintenance: restrict existing access without changing any user rows.
-- Verified against the live production function signatures and policy names.
-- Apply transactionally; fail quickly if an existing workload holds a lock.
BEGIN;
SET LOCAL lock_timeout = '3s';

-- These two functions reference built-ins and fully qualified application tables.
ALTER FUNCTION public.admin_jsonb_array(jsonb) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.spend_xp(uuid, integer) SET search_path = pg_catalog, pg_temp;

-- Each function already rejects an anonymous call in its body. Remove the
-- redundant public/anon execute grant while retaining existing signed-in and
-- service-role access. Do not revoke the stokvel helper used by public RLS policies.
REVOKE EXECUTE ON FUNCTION public.spend_xp(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.spend_xp(uuid, integer) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.merge_weekly_stats(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_weekly_stats(uuid, text, jsonb) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.record_session_heartbeat(uuid, integer, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_session_heartbeat(uuid, integer, text, text, boolean) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.merge_user_progress_max(uuid, integer, integer, integer, integer, text[], text[], integer, text, jsonb, integer, date, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_user_progress_max(uuid, integer, integer, integer, integer, text[], text[], integer, text, jsonb, integer, date, integer, text) TO authenticated, service_role;

-- The two in-app feedback forms always submit the signed-in user's ID and do
-- not set email_status. Server-side administrative inserts use the service role.
ALTER POLICY "Users can insert feedback" ON public.feedback
  TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND email_status IS NULL);

-- Avatars are deliberately served from a public bucket via getPublicUrl().
-- Public download URLs remain available; selecting rows (including listing)
-- is restricted to one's own folder, preserving upload/upsert/update/delete.
ALTER POLICY "Avatar images are publicly readable" ON storage.objects
  TO authenticated USING (bucket_id = 'avatars' AND split_part(name, '/', 1) = (SELECT auth.uid())::text);

-- Check that anonymous execution is actually denied and current callers retain access.
DO $$
DECLARE
  signature text;
BEGIN
  FOREACH signature IN ARRAY ARRAY[
    'public.spend_xp(uuid,integer)',
    'public.merge_weekly_stats(uuid,text,jsonb)',
    'public.record_session_heartbeat(uuid,integer,text,text,boolean)',
    'public.merge_user_progress_max(uuid,integer,integer,integer,integer,text[],text[],integer,text,jsonb,integer,date,integer,text)'
  ] LOOP
    IF has_function_privilege('anon', signature, 'EXECUTE') OR
       NOT has_function_privilege('authenticated', signature, 'EXECUTE') OR
       NOT has_function_privilege('service_role', signature, 'EXECUTE') THEN
      RAISE EXCEPTION 'Unexpected execute grants on %', signature;
    END IF;
  END LOOP;
END $$;
COMMIT;

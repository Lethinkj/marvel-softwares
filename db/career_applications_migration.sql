-- Run after career_roles_migration.sql.
BEGIN;

CREATE TABLE IF NOT EXISTS public.dev_career_reviewers (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.dev_career_applications (
    id uuid PRIMARY KEY,
    role_id text NOT NULL REFERENCES public.dev_career_roles(id) ON DELETE RESTRICT,
    role_title text NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    phone text,
    resume_url text NOT NULL,
    cover_note text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dev_career_applications_recent
    ON public.dev_career_applications (created_at DESC, id DESC);

ALTER TABLE public.dev_career_reviewers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dev_career_applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dev_career_reviewers, public.dev_career_applications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.dev_career_applications TO authenticated;

CREATE OR REPLACE FUNCTION public.dev_can_review_career_applications()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.dev_career_reviewers WHERE user_id = (SELECT auth.uid())
    );
$$;

REVOKE ALL ON FUNCTION public.dev_can_review_career_applications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dev_can_review_career_applications() TO authenticated;

DROP POLICY IF EXISTS career_reviewers_read_applications ON public.dev_career_applications;
CREATE POLICY career_reviewers_read_applications ON public.dev_career_applications
    FOR SELECT TO authenticated USING ((SELECT public.dev_can_review_career_applications()));

CREATE OR REPLACE FUNCTION public.dev_submit_career_application(
    request_id uuid, opening_id text, applicant_name text, applicant_email text,
    applicant_phone text, applicant_resume_url text, applicant_note text
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    opening_title text;
    clean_name text := trim(coalesce(applicant_name, ''));
    clean_email text := trim(coalesce(applicant_email, ''));
    clean_phone text := trim(coalesce(applicant_phone, ''));
    clean_resume_url text := trim(coalesce(applicant_resume_url, ''));
    clean_note text := trim(coalesce(applicant_note, ''));
BEGIN
    IF request_id IS NULL OR char_length(clean_name) NOT BETWEEN 1 AND 120
        OR char_length(clean_email) > 254 OR clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
        OR char_length(clean_phone) > 40 OR char_length(clean_resume_url) > 2048
        OR clean_resume_url !~* '^https?://[^[:space:]/\\]+[^[:space:]\\]*$'
        OR char_length(clean_note) > 3000 THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid application details';
    END IF;

    -- A retry after a successful insert stays successful, even if the role has since closed.
    IF EXISTS (SELECT 1 FROM public.dev_career_applications WHERE id = request_id AND role_id = opening_id) THEN
        RETURN;
    END IF;

    -- Serialize against unpublishing the role.
    SELECT title INTO opening_title FROM public.dev_career_roles
        WHERE id = opening_id AND is_published FOR SHARE;
    IF opening_title IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'This role is no longer accepting applications';
    END IF;

    INSERT INTO public.dev_career_applications (id, role_id, role_title, full_name, email, phone, resume_url, cover_note)
        VALUES (request_id, opening_id, opening_title, clean_name, clean_email, nullif(clean_phone, ''), clean_resume_url, nullif(clean_note, ''))
        ON CONFLICT (id) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.dev_submit_career_application(uuid, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dev_submit_career_application(uuid, text, text, text, text, text, text) TO anon, authenticated;

COMMIT;

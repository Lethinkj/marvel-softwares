-- Run in the Supabase SQL Editor. Existing career listings start as drafts.
BEGIN;

CREATE TABLE IF NOT EXISTS public.dev_career_roles (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 140),
    department text NOT NULL CHECK (length(trim(department)) BETWEEN 1 AND 80),
    employment_type text NOT NULL CHECK (length(trim(employment_type)) BETWEEN 1 AND 80),
    location text NOT NULL CHECK (length(trim(location)) BETWEEN 1 AND 140),
    experience text NOT NULL DEFAULT '' CHECK (length(experience) <= 100),
    summary text NOT NULL CHECK (length(trim(summary)) BETWEEN 1 AND 6000),
    skills text[] NOT NULL DEFAULT '{}',
    is_published boolean NOT NULL DEFAULT false,
    published_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.dev_career_roles ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE OR REPLACE FUNCTION public.dev_stamp_career_role()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    NEW.updated_at := clock_timestamp();
    IF NEW.deleted_at IS NOT NULL THEN
        NEW.is_published := false;
    END IF;
    IF NOT NEW.is_published THEN
        NEW.published_at := NULL;
    ELSIF TG_OP = 'INSERT' OR NOT OLD.is_published THEN
        NEW.published_at := NEW.updated_at;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS dev_stamp_career_role ON public.dev_career_roles;
CREATE TRIGGER dev_stamp_career_role BEFORE INSERT OR UPDATE ON public.dev_career_roles
FOR EACH ROW EXECUTE FUNCTION public.dev_stamp_career_role();

ALTER TABLE public.dev_career_roles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dev_career_roles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.dev_career_roles TO anon, authenticated;

DROP POLICY IF EXISTS career_read_open ON public.dev_career_roles;
CREATE POLICY career_read_open ON public.dev_career_roles FOR SELECT TO anon, authenticated
USING (is_published AND deleted_at IS NULL);

DROP POLICY IF EXISTS career_publisher ON public.dev_career_roles;

-- Career administration reuses the signed-in dev_admin session. The client sends
-- the opaque session token in a request header, and only these security-definer
-- functions can use it to read drafts or write role records.
CREATE OR REPLACE FUNCTION public.dev_require_admin_session()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    request_headers jsonb;
    session_token text;
    current_admin_id uuid;
BEGIN
    request_headers := COALESCE(
        NULLIF(current_setting('request.headers', true), ''),
        '{}'
    )::jsonb;
    session_token := request_headers ->> 'x-marvel-admin-session';

    SELECT a.admin_id
    INTO current_admin_id
    FROM public.dev_admin_sessions AS s
    JOIN public.dev_admins AS a ON a.admin_id = s.admin_id
    WHERE s.token_hash = session_token
      AND s.is_revoked = false
      AND s.expires_at > clock_timestamp()
      AND a.is_active = true;

    IF current_admin_id IS NULL THEN
        RAISE EXCEPTION 'invalid_or_expired_admin_session' USING ERRCODE = '42501';
    END IF;

    UPDATE public.dev_admin_sessions
    SET last_activity_at = clock_timestamp()
    WHERE token_hash = session_token;

    RETURN current_admin_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.dev_list_career_roles()
RETURNS SETOF public.dev_career_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM public.dev_require_admin_session();
    RETURN QUERY
    SELECT * FROM public.dev_career_roles
    WHERE deleted_at IS NULL
    ORDER BY is_published DESC, updated_at DESC, id;
END;
$$;

CREATE OR REPLACE FUNCTION public.dev_create_career_role(
    p_id text,
    p_title text,
    p_department text,
    p_employment_type text,
    p_location text,
    p_experience text,
    p_summary text,
    p_skills text[],
    p_is_published boolean
)
RETURNS public.dev_career_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    saved_role public.dev_career_roles;
BEGIN
    PERFORM public.dev_require_admin_session();
    INSERT INTO public.dev_career_roles (
        id, title, department, employment_type, location, experience, summary, skills, is_published
    ) VALUES (
        p_id, p_title, p_department, p_employment_type, p_location,
        p_experience, p_summary, p_skills, p_is_published
    )
    RETURNING * INTO saved_role;
    RETURN saved_role;
END;
$$;

CREATE OR REPLACE FUNCTION public.dev_update_career_role(
    p_id text,
    p_expected_updated_at timestamptz,
    p_title text,
    p_department text,
    p_employment_type text,
    p_location text,
    p_experience text,
    p_summary text,
    p_skills text[],
    p_is_published boolean
)
RETURNS public.dev_career_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    saved_role public.dev_career_roles;
BEGIN
    PERFORM public.dev_require_admin_session();
    UPDATE public.dev_career_roles
    SET title = p_title,
        department = p_department,
        employment_type = p_employment_type,
        location = p_location,
        experience = p_experience,
        summary = p_summary,
        skills = p_skills,
        is_published = p_is_published
    WHERE id = p_id AND updated_at = p_expected_updated_at AND deleted_at IS NULL
    RETURNING * INTO saved_role;

    IF saved_role.id IS NULL THEN
        RAISE EXCEPTION 'career_role_conflict';
    END IF;
    RETURN saved_role;
END;
$$;

CREATE OR REPLACE FUNCTION public.dev_delete_career_role(
    p_id text,
    p_expected_updated_at timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM public.dev_require_admin_session();
    -- Keep the role ID so applications remain attached and seed jobs aren't re-created.
    UPDATE public.dev_career_roles
    SET deleted_at = clock_timestamp(), is_published = false
    WHERE id = p_id AND updated_at = p_expected_updated_at AND deleted_at IS NULL;

    IF NOT FOUND AND NOT EXISTS (
        SELECT 1 FROM public.dev_career_roles WHERE id = p_id AND deleted_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'career_role_conflict';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.dev_require_admin_session() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dev_list_career_roles() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dev_create_career_role(text, text, text, text, text, text, text, text[], boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dev_update_career_role(text, timestamptz, text, text, text, text, text, text, text[], boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dev_delete_career_role(text, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dev_list_career_roles() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dev_create_career_role(text, text, text, text, text, text, text, text[], boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dev_update_career_role(text, timestamptz, text, text, text, text, text, text, text[], boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dev_delete_career_role(text, timestamptz) TO anon, authenticated;

INSERT INTO public.dev_career_roles (id, title, department, employment_type, location, experience, summary, skills)
VALUES
    ('full-stack-developer', 'Full-Stack Developer', 'Engineering', 'Full-time', 'Remote / Hybrid', '1–4 years', 'Own features end-to-end — from an API contract or Figma handoff to a polished, production-ready experience used by real businesses.', ARRAY['React', 'Node.js', 'PostgreSQL', 'REST APIs']),
    ('frontend-developer', 'Frontend Developer (React)', 'Engineering', 'Full-time', 'Remote', '1–3 years', 'Turn thoughtful designs into fast, accessible interfaces that feel effortless on every screen and every connection.', ARRAY['React', 'TypeScript', 'Tailwind CSS', 'Accessibility']),
    ('backend-developer', 'Backend Developer (Node.js)', 'Engineering', 'Full-time', 'Hybrid · Nagercoil', '2–5 years', 'Design clean APIs and dependable data models for the systems our clients run their businesses on every day.', ARRAY['Node.js', 'Express', 'PostgreSQL', 'System design']),
    ('mobile-app-developer', 'Mobile App Developer', 'Engineering', 'Full-time', 'Remote', '1–4 years', 'Build cross-platform mobile experiences that are quick to ship, smooth to use and ready for real-world scale.', ARRAY['Flutter', 'React Native', 'Firebase', 'REST APIs']),
    ('ai-automation-engineer', 'AI & Automation Engineer', 'Engineering', 'Full-time', 'Remote', '2+ years', 'Prototype and ship practical AI workflows that save our clients hours every week — not just impressive demos.', ARRAY['Python', 'LLM APIs', 'n8n', 'Vector databases']),
    ('ui-ux-designer', 'UI/UX Designer', 'Design', 'Full-time', 'Remote', '1–3 years', 'Shape product experiences from first sketch to a maintainable design system — and see your work ship in weeks, not quarters.', ARRAY['Figma', 'Design systems', 'Prototyping', 'User research']),
    ('seo-specialist', 'Digital Marketing & SEO Specialist', 'Marketing', 'Full-time', 'Remote', '1–3 years', 'Help the products we build get found through technical SEO, useful content and clean, honest measurement.', ARRAY['Technical SEO', 'GA4', 'Content', 'Search Console']),
    ('business-development-executive', 'Business Development Executive', 'Business', 'Full-time', 'Hybrid · Nagercoil', '0–2 years', 'Talk to founders, understand the problems behind their ideas and connect them with the right Marvel team.', ARRAY['Communication', 'CRM', 'Lead generation', 'Consulting'])
ON CONFLICT (id) DO NOTHING;

COMMIT;

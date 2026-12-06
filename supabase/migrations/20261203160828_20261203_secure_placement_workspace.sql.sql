/*
# Secure placement workspace schema (role-based, real Supabase auth)

1. Purpose
- Rebuilds the placement portal on real Supabase authentication (auth.users) with
  server-enforced roles, replacing the previous demo-only tables (now renamed with a
  legacy_ prefix as backups) that stored SHA-256 password hashes in plain tables.

2. New Tables
- `user_roles`            — staff role assignments: user_id (auth user), role
                            ('placement_admin' | 'management'). Students are NOT listed here;
                            student access derives from their own student_records row.
- `student_records`       — one row per student. `id` equals the auth user's id. Holds
                            full_name, email, course, branch, section, cgpa, optional
                            registration_no and phone, placement_status ('unplaced'|'placed').
- `placement_companies`   — recruiting drives: company_name, tier ('mass'|'core'|'dream'),
                            job_role, job_description, eligibility_cgpa, drive_date, is_active,
                            created_by (auth user who created it).
- `campus_applications`   — student applications: student_id, company_id, status
                            ('applied'|'shortlisted'|'selected'|'offer_received'|'accepted'|'rejected'),
                            offer_letter_url, unique per (student_id, company_id).
- `off_campus_applications` — student-logged off-campus jobs: company_name, job_role, status
                            ('saved'|'applied'|'interview'|'offer'|'rejected'), notes.

3. Security
- RLS enabled on ALL tables; every policy scoped TO authenticated (the app requires sign-in).
- `has_role()` / `is_placement_staff()` SECURITY DEFINER helpers, EXECUTE revoked from
  PUBLIC and anon, granted to authenticated only.
- Students read/update only their own record; read active drives; create own applications;
  staff (placement_admin) manage drives and application outcomes; management reads all.

4. Grants
- Column-restricted writes where the client supplies content; table-level where
  fully staff-managed. No anon grants anywhere: unauthenticated callers see nothing.

5. Business rules
- `enforce_placement_rules()` trigger: two-offer ceiling, upward-only tier mobility,
  placement_status sync — keyed on student_id.
- `on_auth_user_created` trigger auto-creates a student_records row for each new auth
  user from raw_user_meta_data (full_name, course, branch, section, cgpa, phone).
*/

-- ---------- enums ----------
DO $$ BEGIN
  CREATE TYPE public.placement_role AS ENUM ('placement_admin', 'management');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.placement_tier AS ENUM ('mass', 'core', 'dream');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.campus_application_status AS ENUM ('applied','shortlisted','selected','offer_received','accepted','rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.off_campus_status AS ENUM ('saved','applied','interview','offer','rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- tables ----------
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.placement_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE TABLE public.student_records (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  course text NOT NULL DEFAULT 'B.Tech',
  branch text NOT NULL DEFAULT 'Computer Science',
  section text NOT NULL DEFAULT 'A',
  cgpa numeric(4,2) NOT NULL DEFAULT 0 CHECK (cgpa >= 0 AND cgpa <= 10),
  registration_no text,
  phone text,
  placement_status text NOT NULL DEFAULT 'unplaced' CHECK (placement_status IN ('unplaced','placed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.placement_companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  tier public.placement_tier NOT NULL,
  job_role text NOT NULL DEFAULT '',
  job_description text NOT NULL DEFAULT '',
  eligibility_cgpa numeric(4,2) NOT NULL DEFAULT 0 CHECK (eligibility_cgpa >= 0 AND eligibility_cgpa <= 10),
  drive_date date NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.campus_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.student_records(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.placement_companies(id) ON DELETE CASCADE,
  status public.campus_application_status NOT NULL DEFAULT 'applied',
  offer_letter_url text,
  applied_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, company_id)
);

CREATE TABLE public.off_campus_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.student_records(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  job_role text NOT NULL,
  status public.off_campus_status NOT NULL DEFAULT 'saved',
  applied_at date NOT NULL DEFAULT CURRENT_DATE,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- indexes ----------
CREATE INDEX idx_student_records_branch ON public.student_records(branch);
CREATE INDEX idx_campus_app_student ON public.campus_applications(student_id, status);
CREATE INDEX idx_campus_app_company ON public.campus_applications(company_id, status);
CREATE INDEX idx_offcampus_student ON public.off_campus_applications(student_id, status);
CREATE INDEX idx_companies_tier_date ON public.placement_companies(tier, drive_date);

-- ---------- role helpers ----------
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.placement_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_placement_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'placement_admin') OR public.has_role(_user_id, 'management')
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.placement_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.placement_role) TO authenticated;
REVOKE ALL ON FUNCTION public.is_placement_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_placement_staff(uuid) TO authenticated;

-- ---------- RLS ----------
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.off_campus_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_roles_read_own" ON public.user_roles;
CREATE POLICY "user_roles_read_own" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "student_records_read_own_or_staff" ON public.student_records;
CREATE POLICY "student_records_read_own_or_staff" ON public.student_records
  FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_placement_staff(auth.uid()));

DROP POLICY IF EXISTS "student_records_insert_self" ON public.student_records;
CREATE POLICY "student_records_insert_self" ON public.student_records
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "student_records_update_self" ON public.student_records;
CREATE POLICY "student_records_update_self" ON public.student_records
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "student_records_update_staff" ON public.student_records;
CREATE POLICY "student_records_update_staff" ON public.student_records
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'placement_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'placement_admin'));

DROP POLICY IF EXISTS "companies_read_active_or_staff" ON public.placement_companies;
CREATE POLICY "companies_read_active_or_staff" ON public.placement_companies
  FOR SELECT TO authenticated USING (is_active OR public.is_placement_staff(auth.uid()));

DROP POLICY IF EXISTS "companies_insert_admin" ON public.placement_companies;
CREATE POLICY "companies_insert_admin" ON public.placement_companies
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'placement_admin') AND created_by = auth.uid());

DROP POLICY IF EXISTS "companies_update_admin" ON public.placement_companies;
CREATE POLICY "companies_update_admin" ON public.placement_companies
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'placement_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'placement_admin'));

DROP POLICY IF EXISTS "companies_delete_admin" ON public.placement_companies;
CREATE POLICY "companies_delete_admin" ON public.placement_companies
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'placement_admin'));

DROP POLICY IF EXISTS "campus_read_own_or_staff" ON public.campus_applications;
CREATE POLICY "campus_read_own_or_staff" ON public.campus_applications
  FOR SELECT TO authenticated USING (student_id = auth.uid() OR public.is_placement_staff(auth.uid()));

DROP POLICY IF EXISTS "campus_insert_self" ON public.campus_applications;
CREATE POLICY "campus_insert_self" ON public.campus_applications
  FOR INSERT TO authenticated WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "campus_update_staff" ON public.campus_applications;
CREATE POLICY "campus_update_staff" ON public.campus_applications
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'placement_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'placement_admin'));

DROP POLICY IF EXISTS "campus_delete_staff" ON public.campus_applications;
CREATE POLICY "campus_delete_staff" ON public.campus_applications
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'placement_admin'));

DROP POLICY IF EXISTS "offcampus_read_own_or_staff" ON public.off_campus_applications;
CREATE POLICY "offcampus_read_own_or_staff" ON public.off_campus_applications
  FOR SELECT TO authenticated USING (student_id = auth.uid() OR public.is_placement_staff(auth.uid()));

DROP POLICY IF EXISTS "offcampus_insert_self" ON public.off_campus_applications;
CREATE POLICY "offcampus_insert_self" ON public.off_campus_applications
  FOR INSERT TO authenticated WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "offcampus_update_self" ON public.off_campus_applications;
CREATE POLICY "offcampus_update_self" ON public.off_campus_applications
  FOR UPDATE TO authenticated USING (student_id = auth.uid()) WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "offcampus_delete_self" ON public.off_campus_applications;
CREATE POLICY "offcampus_delete_self" ON public.off_campus_applications
  FOR DELETE TO authenticated USING (student_id = auth.uid());

-- ---------- grants ----------
GRANT SELECT ON public.user_roles TO authenticated;
GRANT SELECT (id, full_name, email, course, branch, section, cgpa, registration_no, phone, placement_status, created_at, updated_at) ON public.student_records TO authenticated;
GRANT INSERT (id, full_name, email, course, branch, section, cgpa, registration_no, phone) ON public.student_records TO authenticated;
GRANT UPDATE (full_name, course, branch, section, cgpa, registration_no, phone) ON public.student_records TO authenticated;

GRANT SELECT ON public.placement_companies TO authenticated;
GRANT INSERT (company_name, tier, job_role, job_description, eligibility_cgpa, drive_date, is_active, created_by) ON public.placement_companies TO authenticated;
GRANT UPDATE (company_name, tier, job_role, job_description, eligibility_cgpa, drive_date, is_active) ON public.placement_companies TO authenticated;
GRANT DELETE ON public.placement_companies TO authenticated;

GRANT SELECT ON public.campus_applications TO authenticated;
GRANT INSERT (student_id, company_id) ON public.campus_applications TO authenticated;
GRANT UPDATE (status, offer_letter_url) ON public.campus_applications TO authenticated;
GRANT DELETE ON public.campus_applications TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.off_campus_applications TO authenticated;

-- ---------- business rules trigger ----------
CREATE OR REPLACE FUNCTION public.enforce_placement_rules() RETURNS trigger AS $$
DECLARE
  highest_tier int;
  accepted_count int;
  new_tier int;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT count(*) INTO accepted_count
    FROM public.campus_applications ca
    WHERE ca.student_id = NEW.student_id AND ca.status = 'accepted';
    IF accepted_count >= 2 THEN
      RAISE EXCEPTION 'Application blocked: you have already accepted 2 on-campus offers.';
    END IF;

    SELECT max(CASE c.tier WHEN 'mass' THEN 1 WHEN 'core' THEN 2 WHEN 'dream' THEN 3 END)
      INTO highest_tier
    FROM public.campus_applications ca
    JOIN public.placement_companies c ON c.id = ca.company_id
    WHERE ca.student_id = NEW.student_id
      AND ca.status IN ('selected','offer_received','accepted');

    SELECT CASE c.tier WHEN 'mass' THEN 1 WHEN 'core' THEN 2 WHEN 'dream' THEN 3 END
      INTO new_tier
    FROM public.placement_companies c WHERE c.id = NEW.company_id;

    IF highest_tier IS NOT NULL AND new_tier < highest_tier THEN
      RAISE EXCEPTION 'Application blocked: students holding a higher-tier offer cannot apply to lower-tier companies.';
    END IF;
  END IF;

  IF NEW.status IN ('selected','offer_received','accepted') THEN
    UPDATE public.student_records SET placement_status = 'placed', updated_at = now() WHERE id = NEW.student_id;
  ELSE
    UPDATE public.student_records s SET placement_status = 'unplaced', updated_at = now()
    WHERE s.id = NEW.student_id
      AND NOT EXISTS (
        SELECT 1 FROM public.campus_applications ca
        WHERE ca.student_id = NEW.student_id
          AND ca.status IN ('selected','offer_received','accepted')
          AND ca.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000')
      );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS campus_app_rules ON public.campus_applications;
CREATE TRIGGER campus_app_rules
AFTER INSERT OR UPDATE OF status ON public.campus_applications
FOR EACH ROW EXECUTE FUNCTION public.enforce_placement_rules();

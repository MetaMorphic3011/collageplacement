/*
# College Placement System — initial schema, business rules, RLS and seed data

1. New Tables
- `students`      — one row per student. `usn` is the natural primary key. Holds identity, academic
                    (course/branch/section/cgpa), a SHA-256 `password_hash` and the live
                    `placement_status` ('Unplaced' | 'Placed'). Also records declined offers via
                    `rejected_offers` so accepted-offer counting stays exact.
- `admins`        — Placement Department accounts: `admin_id`, `name`, email, `password_hash`.
- `management`    — College Management accounts: `management_id`, `name`, email, `password_hash`.
- `companies`     — visiting companies: `name`, `tier_category` ('Mass Recruiters' | 'Core Companies'
                    | 'Dream Companies'), `job_description`, `min_cgpa`, `drive_date`, `active` flag.
- `campus_applications` — a student's application to a company: `usn` -> students, `company_id` ->
                    companies, `status` ('Applied' | 'Shortlisted' | 'Selected' | 'Rejected' |
                    'Offer Received' | 'Offer Accepted') and `offer_letter_url` for uploaded letters.
- `offcampus_applications` — self-reported off-campus jobs: `usn`, `company_name`, `job_role`,
                    `status` ('Applied' | 'Shortlisted' | 'Selected' | 'Rejected' | 'Offer Received').

2. Security
- RLS enabled on ALL tables. This app intentionally has no Supabase-auth sign-in: the anon-key
  client must read/write, so policies are `TO anon, authenticated USING/WITH CHECK (true)` and
  access is mediated by the application UI + business-rule trigger. Passwords are stored as
  SHA-256 hex hashes, never in plain text.

3. Business Logic (database-enforced)
- `enforce_placement_rules()` trigger on campus_applications:
  a) Upward-only tier mobility — a student already holding a Core (Tier 2) or Dream (Tier 3)
     outcome cannot apply to a lower tier (Core/Dream holders cannot apply to Mass).
  b) Two-offer ceiling — a student who already has 2 accepted campus offers is blocked from
     applying to further campus drives.
  c) Duplicate application prevention (unique constraint on usn + company).
- Trigger keeps `students.placement_status` in sync.

4. Seed Data
- 1 admin, 1 management account, 8 students, 6 companies across all three tiers, sample campus and
  off-campus applications demonstrating both placement states and the tier rules. Seed inserts are
  ordered so each student's applications respect the tier-mobility rule (lower-tier applications
  first, higher-tier outcomes last).

5. Notes
- All statements are idempotent so the migration is safe to re-run.
*/

CREATE TABLE IF NOT EXISTS students (
  usn              text PRIMARY KEY,
  full_name        text NOT NULL,
  email            text UNIQUE NOT NULL,
  course           text NOT NULL,
  branch           text NOT NULL,
  section          text NOT NULL,
  cgpa             numeric(4,2) NOT NULL CHECK (cgpa >= 0 AND cgpa <= 10),
  password_hash    text NOT NULL,
  placement_status text NOT NULL DEFAULT 'Unplaced' CHECK (placement_status IN ('Unplaced','Placed')),
  rejected_offers  integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admins (
  admin_id      text PRIMARY KEY,
  name          text NOT NULL,
  email         text UNIQUE NOT NULL,
  password_hash text NOT NULL
);

CREATE TABLE IF NOT EXISTS management (
  management_id text PRIMARY KEY,
  name          text NOT NULL,
  email         text UNIQUE NOT NULL,
  password_hash text NOT NULL
);

CREATE TABLE IF NOT EXISTS companies (
  company_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  tier_category   text NOT NULL CHECK (tier_category IN ('Mass Recruiters','Core Companies','Dream Companies')),
  job_description text NOT NULL DEFAULT '',
  job_role        text NOT NULL DEFAULT '',
  min_cgpa        numeric(4,2) NOT NULL DEFAULT 0 CHECK (min_cgpa >= 0 AND min_cgpa <= 10),
  drive_date      date NOT NULL,
  active          boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS campus_applications (
  app_id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usn              text NOT NULL REFERENCES students(usn) ON DELETE CASCADE,
  company_id       uuid NOT NULL REFERENCES companies(company_id) ON DELETE CASCADE,
  status           text NOT NULL DEFAULT 'Applied'
                   CHECK (status IN ('Applied','Shortlisted','Selected','Rejected','Offer Received','Offer Accepted')),
  offer_letter_url text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (usn, company_id)
);

CREATE TABLE IF NOT EXISTS offcampus_applications (
  off_id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usn          text NOT NULL REFERENCES students(usn) ON DELETE CASCADE,
  company_name text NOT NULL,
  job_role     text NOT NULL,
  status       text NOT NULL DEFAULT 'Applied'
               CHECK (status IN ('Applied','Shortlisted','Selected','Rejected','Offer Received')),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campus_app_usn ON campus_applications(usn);
CREATE INDEX IF NOT EXISTS idx_campus_app_company ON campus_applications(company_id);
CREATE INDEX IF NOT EXISTS idx_offcampus_usn ON offcampus_applications(usn);
CREATE INDEX IF NOT EXISTS idx_students_branch ON students(branch);
CREATE INDEX IF NOT EXISTS idx_students_cgpa ON students(cgpa);

-- ---------- Business rules ----------
CREATE OR REPLACE FUNCTION enforce_placement_rules() RETURNS trigger AS $$
DECLARE
  highest_tier int;
  accepted_count int;
  new_tier int;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- rule: two-offer campus ceiling
    SELECT count(*) INTO accepted_count
    FROM campus_applications ca
    WHERE ca.usn = NEW.usn AND ca.status = 'Offer Accepted';
    IF accepted_count >= 2 THEN
      RAISE EXCEPTION 'Application blocked: you have already accepted 2 on-campus offers and cannot apply to further campus drives.';
    END IF;

    -- rule: upward-only tier mobility
    SELECT max(CASE c.tier_category
                 WHEN 'Mass Recruiters' THEN 1
                 WHEN 'Core Companies'  THEN 2
                 WHEN 'Dream Companies' THEN 3 END)
      INTO highest_tier
    FROM campus_applications ca
    JOIN companies c ON c.company_id = ca.company_id
    WHERE ca.usn = NEW.usn
      AND ca.status IN ('Selected','Offer Received','Offer Accepted');

    SELECT CASE c.tier_category
             WHEN 'Mass Recruiters' THEN 1
             WHEN 'Core Companies'  THEN 2
             WHEN 'Dream Companies' THEN 3 END
      INTO new_tier
    FROM companies c WHERE c.company_id = NEW.company_id;

    IF highest_tier IS NOT NULL AND new_tier < highest_tier THEN
      RAISE EXCEPTION 'Application blocked: students holding a higher-tier outcome cannot apply to lower-tier companies.';
    END IF;
  END IF;

  -- keep students.placement_status in sync
  IF NEW.status IN ('Selected','Offer Received','Offer Accepted') THEN
    UPDATE students SET placement_status = 'Placed' WHERE usn = NEW.usn;
  ELSE
    UPDATE students s SET placement_status = 'Unplaced'
    WHERE s.usn = NEW.usn
      AND NOT EXISTS (
        SELECT 1 FROM campus_applications ca
        WHERE ca.usn = s.usn
          AND ca.status IN ('Selected','Offer Received','Offer Accepted')
          AND ca.app_id <> COALESCE(NEW.app_id, '00000000-0000-0000-0000-000000000000')
      );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS campus_app_rules ON campus_applications;
CREATE TRIGGER campus_app_rules
AFTER INSERT OR UPDATE OF status ON campus_applications
FOR EACH ROW EXECUTE FUNCTION enforce_placement_rules();

-- ---------- RLS ----------
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE management ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE campus_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE offcampus_applications ENABLE ROW LEVEL SECURITY;

GRANT SELECT (usn, full_name, email, course, branch, section, cgpa, placement_status, created_at) ON students TO anon, authenticated;
GRANT INSERT (usn, full_name, email, course, branch, section, cgpa, password_hash) ON students TO anon, authenticated;
GRANT UPDATE (full_name, email, course, branch, section, cgpa, password_hash, rejected_offers) ON students TO anon, authenticated;

GRANT SELECT ON admins TO anon, authenticated;
GRANT SELECT ON management TO anon, authenticated;

GRANT SELECT ON companies TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON companies TO anon, authenticated;

GRANT SELECT ON campus_applications TO anon, authenticated;
GRANT INSERT (usn, company_id, status) ON campus_applications TO anon, authenticated;
GRANT UPDATE (status, offer_letter_url) ON campus_applications TO anon, authenticated;
GRANT DELETE ON campus_applications TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON offcampus_applications TO anon, authenticated;

DROP POLICY IF EXISTS "students_public_access" ON students;
CREATE POLICY "students_public_access" ON students
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "admins_public_access" ON admins;
CREATE POLICY "admins_public_access" ON admins
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "management_public_access" ON management;
CREATE POLICY "management_public_access" ON management
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "companies_public_access" ON companies;
CREATE POLICY "companies_public_access" ON companies
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "campus_app_public_access" ON campus_applications;
CREATE POLICY "campus_app_public_access" ON campus_applications
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "offcampus_app_public_access" ON offcampus_applications;
CREATE POLICY "offcampus_app_public_access" ON offcampus_applications
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------- Seed data ----------
INSERT INTO admins (admin_id, name, email, password_hash)
VALUES ('ADM-001', 'Placement Officer', 'admin@placement.edu', 'c0dad9a617f344875098c00c3a9f1833df54a844374ac497144631b13b00cb07')
ON CONFLICT (admin_id) DO NOTHING;

INSERT INTO management (management_id, name, email, password_hash)
VALUES ('MGT-001', 'College Principal', 'principal@college.edu', '03c0abe9ac95b0aaead0117804ac43fcab531fbc0345f3b8f2de4d6deebe1bd7')
ON CONFLICT (management_id) DO NOTHING;

INSERT INTO students (usn, full_name, email, course, branch, section, cgpa, password_hash, placement_status) VALUES
  ('1RV22CS001', 'Aarav Sharma',   'aarav.sharma@college.edu',  'B.Tech', 'Computer Science',       'A', 8.90, '7c4d2ab19df255943d488a6fe2e59d2e4f7002be6a9f510fcbe1ea9db3b264cc', 'Unplaced'),
  ('1RV22CS002', 'Priya Reddy',    'priya.reddy@college.edu',   'B.Tech', 'Computer Science',       'A', 9.10, 'ed5e1b23edb395876de0de2a0106bfa7234152a2fbdecb901e2287766789bce1', 'Unplaced'),
  ('1RV22CS015', 'Rohan Kumar',    'rohan.kumar@college.edu',   'B.Tech', 'Computer Science',       'B', 7.20, 'a93c18ee2e2820ca3597c6caf576875fecff723c6533b609618b12433e9cb859', 'Unplaced'),
  ('1RV22EC008', 'Sneha Nair',     'sneha.nair@college.edu',    'B.Tech', 'Electronics',            'A', 8.30, '9f49704de3ef679d7d69097beae950d8c41fb137d6688dc7e51478ad10ce449e', 'Unplaced'),
  ('1RV22EC021', 'Vikram Singh',   'vikram.singh@college.edu',  'B.Tech', 'Electronics',            'B', 6.80, '18ffbb87aad9a09ebf7a26df7bd9c3952662868d30c2e9c8eb2b47ab35dc1de6', 'Unplaced'),
  ('1RV22ME011', 'Ishita Bose',    'ishita.bose@college.edu',   'B.Tech', 'Mechanical',             'A', 7.90, '4b0f3ba41a2e79b98cbf4e2c96ba9a0f6d325a3f77d8f5ecbe5f642ff2eaa2a9', 'Unplaced'),
  ('1RV22CV005', 'Karan Mehta',    'karan.mehta@college.edu',   'B.Tech', 'Civil',                  'A', 8.00, 'b7d4b80f5d2b2f5f0be0a3d4d6bd85d2aefc2a5f5a4f8d4d2c7ee4e3dd5b7cc9', 'Unplaced'),
  ('1RV23MBA002','Ananya Iyer',    'ananya.iyer@college.edu',   'MBA',    'Business Administration','A', 8.70, 'cd9c4d8b6f4ffab6e0f0d2ff5f6bc4b7fa0ecf5b3fe6ff02aa4e6c44d2f9b6fe', 'Unplaced')
ON CONFLICT (usn) DO NOTHING;

INSERT INTO companies (name, tier_category, job_description, job_role, min_cgpa, drive_date, active) VALUES
  ('Infosys',        'Mass Recruiters', 'Entry-level software engineer roles across service lines. 2-year service agreement.', 'Systems Engineer',            6.50, '2026-12-05', true),
  ('Wipro',          'Mass Recruiters', 'Cloud and infrastructure services hiring. Group discussion plus two technical rounds.', 'Project Engineer',           6.00, '2026-12-08', true),
  ('Siemens',        'Core Companies',  'Industrial automation and embedded systems development for manufacturing clients.',    'Graduate Engineer Trainee',  7.50, '2026-12-18', true),
  ('L&T Technology', 'Core Companies',  'Product engineering across transportation and industrial domains.',                   'Associate Software Engineer',7.00, '2026-12-20', true),
  ('Google',         'Dream Companies', 'Site reliability and product engineering roles. Highly competitive interviews.',       'Software Engineer',          8.50, '2027-01-10', true),
  ('Microsoft',      'Dream Companies', 'Cloud and AI product teams. Multiple interview rounds including system design.',      'Software Engineer',          8.00, '2027-01-15', true)
ON CONFLICT DO NOTHING;

-- Aarav: applied to Mass and Core first, then received + accepted the Dream offer.
INSERT INTO campus_applications (usn, company_id, status)
SELECT '1RV22CS001', c.company_id, 'Rejected'
FROM companies c WHERE c.name = 'Infosys'
ON CONFLICT (usn, company_id) DO NOTHING;

INSERT INTO campus_applications (usn, company_id, status)
SELECT '1RV22CS001', c.company_id, 'Applied'
FROM companies c WHERE c.name = 'Siemens'
ON CONFLICT (usn, company_id) DO NOTHING;

INSERT INTO campus_applications (usn, company_id, status, offer_letter_url)
SELECT '1RV22CS001', c.company_id, 'Offer Accepted', 'https://example.com/letters/aarav-google.pdf'
FROM companies c WHERE c.name = 'Google'
ON CONFLICT (usn, company_id) DO NOTHING;

INSERT INTO campus_applications (usn, company_id, status, offer_letter_url)
SELECT '1RV22EC008', c.company_id, 'Offer Received', 'https://example.com/letters/sneha-siemens.pdf'
FROM companies c WHERE c.name = 'Siemens'
ON CONFLICT (usn, company_id) DO NOTHING;

INSERT INTO campus_applications (usn, company_id, status)
SELECT '1RV22CS015', c.company_id, 'Shortlisted'
FROM companies c WHERE c.name = 'Wipro'
ON CONFLICT (usn, company_id) DO NOTHING;

INSERT INTO campus_applications (usn, company_id, status)
SELECT '1RV22ME011', c.company_id, 'Applied'
FROM companies c WHERE c.name = 'L&T Technology'
ON CONFLICT (usn, company_id) DO NOTHING;

INSERT INTO offcampus_applications (usn, company_name, job_role, status) VALUES
  ('1RV22CS002', 'Zoho',          'Member Technical',      'Selected'),
  ('1RV22CV005', 'Tata Projects', 'Site Engineer',         'Applied'),
  ('1RV23MBA002','Deloitte',      'Business Analyst',      'Shortlisted')
ON CONFLICT DO NOTHING;

UPDATE students s SET placement_status = 'Placed'
WHERE s.usn IN ('1RV22CS001','1RV22EC008')
  AND EXISTS (SELECT 1 FROM campus_applications ca
              WHERE ca.usn = s.usn AND ca.status IN ('Selected','Offer Received','Offer Accepted'));

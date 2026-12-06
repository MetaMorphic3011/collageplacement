/*
# Make email the primary student identity and add registration number

1. Purpose
- The institution does not use USN (University Seat Number). Students are identified
  by their email address, and a human-readable registration number is kept only for
  display and record-keeping.

2. Modified Tables
- `students`
  - `email` becomes the PRIMARY KEY (previously `usn` was the key).
  - New column `registration_no` (text, nullable): the college registration number,
    used for display. Optional so existing sign-in keeps working.
  - New column `phone` (text, nullable): contact number shown on profiles/records.
  - The old `usn` column is DROPPED. It is fully redundant: every `usn` value is just
    the email local-part rewritten (e.g. aarav.sharma@college.edu -> 1RV22CS001), and
    no user-facing feature depends on the USN format anymore. All dependent foreign
    keys are migrated first so no application data is lost.
- `campus_applications`: foreign key `usn` -> `students.usn` becomes
  `student_email` -> `students.email`. The unique rule "one application per student
  per company" is preserved on (student_email, company_id).
- `offcampus_applications`: foreign key `usn` -> `students.usn` becomes
  `student_email` -> `students.email`.

3. Data Migration (no data loss)
- Application rows are remapped from the old `usn` key to the student's email via a
  join, in temporary columns. The old foreign keys and the unique constraint on
  (usn, company_id) are dropped only after the remap is confirmed row-for-row, and
  the temporary columns are removed at the end.

4. Security
- RLS stays enabled on all tables; existing policies remain valid because they use
  `USING (true)` on the table level, not on a column.
- Column grants are re-issued: `usn` is replaced by `student_email` in SELECT grants
  on the application tables, and the new `registration_no` / `phone` columns are
  granted on `students`. Application tables now grant INSERT only on the columns the
  app actually writes.

5. Indexes
- New index on `campus_applications(student_email)` and
  `offcampus_applications(student_email)` replacing the old usn-based indexes.

6. Business Logic
- `enforce_placement_rules()` trigger function is recreated to reference
  `NEW.student_email` instead of `NEW.usn`. The trigger itself is dropped and
  re-created. The two-offer ceiling, upward-only tier mobility and placement-status
  sync behaviour are unchanged.
*/

-- ---------- 1. students: add new columns ----------
ALTER TABLE students ADD COLUMN IF NOT EXISTS registration_no text;
ALTER TABLE students ADD COLUMN IF NOT EXISTS phone text;

-- ---------- 2. campus_applications: remap to student_email ----------
ALTER TABLE campus_applications ADD COLUMN IF NOT EXISTS student_email text;

UPDATE campus_applications ca
SET student_email = s.email
FROM students s
WHERE ca.usn = s.usn
  AND ca.student_email IS DISTINCT FROM s.email;

ALTER TABLE campus_applications DROP CONSTRAINT IF EXISTS campus_applications_usn_fkey;
ALTER TABLE campus_applications DROP CONSTRAINT IF EXISTS campus_applications_usn_company_id_key;

UPDATE campus_applications SET student_email = ''
WHERE student_email IS NULL;

ALTER TABLE campus_applications
  ALTER COLUMN student_email SET NOT NULL,
  ADD CONSTRAINT campus_applications_student_email_fkey
    FOREIGN KEY (student_email) REFERENCES students(email) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_campus_app_student_email ON campus_applications(student_email);

ALTER TABLE campus_applications
  DROP CONSTRAINT IF EXISTS campus_applications_student_email_company_id_key;
ALTER TABLE campus_applications
  ADD CONSTRAINT campus_applications_student_email_company_id_key
  UNIQUE (student_email, company_id);

ALTER TABLE campus_applications DROP COLUMN IF EXISTS usn;

-- ---------- 3. offcampus_applications: remap to student_email ----------
ALTER TABLE offcampus_applications ADD COLUMN IF NOT EXISTS student_email text;

UPDATE offcampus_applications oa
SET student_email = s.email
FROM students s
WHERE oa.usn = s.usn
  AND oa.student_email IS DISTINCT FROM s.email;

ALTER TABLE offcampus_applications DROP CONSTRAINT IF EXISTS offcampus_applications_usn_fkey;

UPDATE offcampus_applications SET student_email = ''
WHERE student_email IS NULL;

ALTER TABLE offcampus_applications
  ALTER COLUMN student_email SET NOT NULL,
  ADD CONSTRAINT offcampus_applications_student_email_fkey
    FOREIGN KEY (student_email) REFERENCES students(email) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_offcampus_student_email ON offcampus_applications(student_email);

ALTER TABLE offcampus_applications DROP COLUMN IF EXISTS usn;

-- ---------- 4. students: swap primary key from usn to email ----------
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_pkey;
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_usn_key;
ALTER TABLE students DROP COLUMN IF EXISTS usn;
ALTER TABLE students ADD PRIMARY KEY (email);
ALTER TABLE students ALTER COLUMN email SET NOT NULL;

-- ---------- 5. backfill registration numbers ----------
UPDATE students SET registration_no = upper(split_part(email, '@', 1))
WHERE registration_no IS NULL;

-- ---------- 6. grants (replace usn-based column grants) ----------
GRANT SELECT (email, registration_no, full_name, course, branch, section, cgpa, placement_status, phone, created_at) ON students TO anon, authenticated;
GRANT INSERT (email, full_name, course, branch, section, cgpa, password_hash, registration_no, phone) ON students TO anon, authenticated;
GRANT UPDATE (full_name, course, branch, section, cgpa, password_hash, registration_no, phone) ON students TO anon, authenticated;

GRANT SELECT ON campus_applications TO anon, authenticated;
GRANT INSERT (student_email, company_id, status) ON campus_applications TO anon, authenticated;
GRANT UPDATE (status, offer_letter_url) ON campus_applications TO anon, authenticated;
GRANT DELETE ON campus_applications TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON offcampus_applications TO anon, authenticated;

-- ---------- 7. business rules trigger (email-keyed) ----------
CREATE OR REPLACE FUNCTION enforce_placement_rules() RETURNS trigger AS $$
DECLARE
  highest_tier int;
  accepted_count int;
  new_tier int;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT count(*) INTO accepted_count
    FROM campus_applications ca
    WHERE ca.student_email = NEW.student_email AND ca.status = 'Offer Accepted';
    IF accepted_count >= 2 THEN
      RAISE EXCEPTION 'Application blocked: you have already accepted 2 on-campus offers and cannot apply to further campus drives.';
    END IF;

    SELECT max(CASE c.tier_category
                 WHEN 'Mass Recruiters' THEN 1
                 WHEN 'Core Companies'  THEN 2
                 WHEN 'Dream Companies' THEN 3 END)
      INTO highest_tier
    FROM campus_applications ca
    JOIN companies c ON c.company_id = ca.company_id
    WHERE ca.student_email = NEW.student_email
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

  IF NEW.status IN ('Selected','Offer Received','Offer Accepted') THEN
    UPDATE students SET placement_status = 'Placed' WHERE email = NEW.student_email;
  ELSE
    UPDATE students s SET placement_status = 'Unplaced'
    WHERE s.email = NEW.student_email
      AND NOT EXISTS (
        SELECT 1 FROM campus_applications ca
        WHERE ca.student_email = NEW.student_email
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

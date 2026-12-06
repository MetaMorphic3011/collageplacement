# Project memory

## Product intent & audience

- College placement management portal for Indian institutions; built as a college project the owner must demo/present.
- Three roles: students (self-registration), placement-cell admin (full operator control), management (read-only oversight).
- Core flows: student registration/sign-in, applying to active drives, application pipeline tracking, off-campus logging, admin pipeline management, company/drive management, analytics dashboards.

## Brand personality & voice

- Indian institutional identity; formal and traditional, not playful.
- Bilingual touches acceptable (Hindi tagline on sign-in); primary UI language is English.
- Familiar Indian context: college branches, Indian recruiters, 10-digit mobile format.

## Visual design & UX direction

- Palette: deep maroon primary, gold accent, cream/light backgrounds (replaced earlier teal theme); Tailwind theme colors configured for maroon/gold/cream across shared UI and charts.
- Sign-in page: maroon header block with gold accent stripe; institutional/corporate feel.
- Tailwind + lucide-react icons only; no extra UI/theme packages.
- Code style: JSX, React hooks, `@/` path alias for `src/` imports.

## Decisions, constraints & rationale

- Student identity: **college email + password** is the authoritative key (USN replaced); optional registration number displayed where useful.
- Registration fields: name, email, phone, course, branch, section, CGPA. Anyone who signs up is automatically a student; staff roles only via seeded/DB-created accounts.
- Branch options normalized to Indian college standards; phone validation is 10-digit Indian mobile.
- Business rules enforced at the data layer:
  - **Two-offer ceiling**: max 2 accepted on-campus offers; further applications blocked after that.
  - **Upward-only tiers**: Mass Recruiter (1) / Core (2) / Dream (3); holding a tier-2 offer blocks tier-1 applications, higher tiers stay open.
- Application pipeline: Applied → Shortlisted → Selected → Offer Received → Offer Accepted/Rejected; admin moves statuses and attaches offer-letter links; placement status auto-updates on offer acceptance.
- Role account map: `principal@college.edu` = read-only management; `bajethaparthik030330@gmail.com` = placement admin (full control). Seeded companies include Infosys, Wipro, Siemens, L&T, Google, Microsoft.
- Demo/seed credentials: student `priya.reddy@college.edu` / `Student@123`; admin `admin@placement.edu` / `Admin@123`.
- Build and type checks must pass after refactors.

## Open questions & assumptions

- **MongoDB Atlas migration in progress (explicit user priority)**: entire DB (accounts, companies, applications) to be moved from Supabase to Atlas; auth will be rebuilt on MongoDB with same emails/passwords/roles. Waiting on user to supply the Atlas connection string (with credentials filled in) and to enable Network Access 0.0.0.0/0. Until then, app still runs on Supabase.
- Data-layer enforcement of email uniqueness unverified until migration lands.
- Management vs admin access boundaries minimally specified (management = read-only analytics/records).
- Internationalization scope beyond the Hindi tagline unconfirmed.
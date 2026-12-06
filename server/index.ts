import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import {
  getDb,
  users,
  companies,
  campusApps,
  offCampusApps,
  verifyPassword,
  hashPassword,
  newId,
  checkCampusRules,
} from './db';
import type { UserDoc, CampusAppDoc } from './db';

const app = express();
app.use(cors());
app.use(express.json());

function publicUser(u: UserDoc) {
  return {
    id: u._id,
    email: u.email,
    full_name: u.full_name,
    role: u.role,
    course: u.course,
    branch: u.branch,
    section: u.section,
    cgpa: u.cgpa,
    registration_no: u.registration_no ?? null,
    phone: u.phone ?? null,
    placement_status: u.placement_status ?? 'unplaced',
  };
}

function sanitizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// ---------- auth ----------

app.post('/api/auth/signin', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  try {
    const db = await getDb();
    const user = await users(db).findOne({ email: sanitizeEmail(email) });
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Incorrect email or password. Please try again.' });
    }
    return res.json({ user: publicUser(user) });
  } catch (e) {
    console.error('signin failed', e);
    return res.status(500).json({ error: 'Could not sign you in. Please try again.' });
  }
});

app.post('/api/auth/signup', async (req, res) => {
  const { email, password, full_name, course, branch, section, cgpa, phone } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || typeof full_name !== 'string') {
    return res.status(400).json({ error: 'Name, email and password are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  const parsedCgpa = Number(cgpa);
  if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
    return res.status(400).json({ error: 'Enter a valid CGPA between 0 and 10.' });
  }
  try {
    const db = await getDb();
    const cleanEmail = sanitizeEmail(email);
    const exists = await users(db).findOne({ email: cleanEmail });
    if (exists) {
      return res.status(409).json({ error: 'An account with this email already exists. Try signing in instead.' });
    }
    const user: UserDoc = {
      _id: newId(),
      email: cleanEmail,
      password_hash: hashPassword(password),
      full_name: String(full_name).trim(),
      role: 'student',
      course: String(course ?? 'B.Tech'),
      branch: String(branch ?? 'Computer Science'),
      section: String(section ?? 'A'),
      cgpa: parsedCgpa,
      registration_no: null,
      phone: typeof phone === 'string' && phone.trim() ? phone.trim() : null,
      placement_status: 'unplaced',
      created_at: new Date().toISOString(),
    };
    await users(db).insertOne(user);
    return res.json({ user: publicUser(user) });
  } catch (e) {
    console.error('signup failed', e);
    return res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.put('/api/auth/password', async (req, res) => {
  const { email, currentPassword, newPassword } = req.body ?? {};
  if (typeof email !== 'string' || typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    return res.status(400).json({ error: 'Missing fields.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  try {
    const db = await getDb();
    const user = await users(db).findOne({ email: sanitizeEmail(email) });
    if (!user || !verifyPassword(currentPassword, user.password_hash)) {
      return res.status(401).json({ error: 'Your current password is incorrect.' });
    }
    await users(db).updateOne({ _id: user._id }, { $set: { password_hash: hashPassword(newPassword) } });
    return res.json({ ok: true });
  } catch (e) {
    console.error('password change failed', e);
    return res.status(500).json({ error: 'Could not update your password. Please try again.' });
  }
});

app.put('/api/profile', async (req, res) => {
  const { userId, full_name, course, branch, section, cgpa, phone } = req.body ?? {};
  if (typeof userId !== 'string') return res.status(400).json({ error: 'Missing user.' });
  const parsedCgpa = Number(cgpa);
  if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
    return res.status(400).json({ error: 'CGPA must be between 0 and 10.' });
  }
  try {
    const db = await getDb();
    const result = await users(db).findOneAndUpdate(
      { _id: userId, role: 'student' },
      {
        $set: {
          full_name: String(full_name).trim(),
          course: String(course),
          branch: String(branch),
          section: String(section),
          cgpa: parsedCgpa,
          phone: typeof phone === 'string' && phone.trim() ? phone.trim() : null,
        },
      },
      { returnDocument: 'after' },
    );
    if (!result) return res.status(404).json({ error: 'Could not save your changes. Please try again.' });
    return res.json({ user: publicUser(result) });
  } catch (e) {
    console.error('profile update failed', e);
    return res.status(500).json({ error: 'Could not save your changes. Please try again.' });
  }
});

// ---------- read endpoints ----------

app.get('/api/companies', async (_req, res) => {
  try {
    const db = await getDb();
    const includeInactive = _req.query.all === 'true';
    const filter = includeInactive ? {} : { is_active: true };
    const rows = await companies(db).find(filter).sort({ drive_date: 1 }).toArray();
    return res.json(rows);
  } catch (e) {
    console.error('companies fetch failed', e);
    return res.status(500).json({ error: 'Could not load companies.' });
  }
});

app.get('/api/students', async (_req, res) => {
  try {
    const db = await getDb();
    const rows = await users(db).find({ role: 'student' }).sort({ full_name: 1 }).toArray();
    return res.json(rows.map(publicUser));
  } catch (e) {
    console.error('students fetch failed', e);
    return res.status(500).json({ error: 'Could not load students.' });
  }
});

app.get('/api/campus-applications', async (_req, res) => {
  try {
    const db = await getDb();
    const rows = await campusApps(db).find({}).sort({ applied_at: -1 }).toArray();
    const mapped = rows.map((r) => ({ ...r, id: r._id }));
    return res.json(mapped);
  } catch (e) {
    console.error('campus apps fetch failed', e);
    return res.status(500).json({ error: 'Could not load applications.' });
  }
});

app.get('/api/off-campus-applications', async (_req, res) => {
  try {
    const db = await getDb();
    const rows = await offCampusApps(db).find({}).sort({ applied_at: -1 }).toArray();
    const mapped = rows.map((r) => ({ ...r, id: r._id }));
    return res.json(mapped);
  } catch (e) {
    console.error('off-campus fetch failed', e);
    return res.status(500).json({ error: 'Could not load off-campus records.' });
  }
});

// ---------- student writes ----------

app.post('/api/campus-applications', async (req, res) => {
  const { student_id, company_id } = req.body ?? {};
  if (typeof student_id !== 'string' || typeof company_id !== 'string') {
    return res.status(400).json({ error: 'Missing application details.' });
  }
  try {
    const db = await getDb();
    const rule = await checkCampusRules(db, student_id, company_id);
    if (!rule.ok) return res.status(400).json({ error: rule.reason });

    const now = new Date().toISOString();
    const doc = {
      _id: newId(),
      student_id,
      company_id,
      status: 'applied' as const,
      offer_letter_url: null,
      applied_at: now,
      updated_at: now,
    };
    await campusApps(db).insertOne(doc);
    return res.json({ ok: true });
  } catch (e) {
    console.error('campus apply failed', e);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.post('/api/off-campus-applications', async (req, res) => {
  const { student_id, company_name, job_role } = req.body ?? {};
  if (typeof student_id !== 'string' || typeof company_name !== 'string' || typeof job_role !== 'string') {
    return res.status(400).json({ error: 'Missing application details.' });
  }
  try {
    const db = await getDb();
    const now = new Date().toISOString();
    await offCampusApps(db).insertOne({
      _id: newId(),
      student_id,
      company_name: company_name.trim(),
      job_role: job_role.trim(),
      status: 'applied',
      notes: '',
      applied_at: now,
      updated_at: now,
    });
    return res.json({ ok: true });
  } catch (e) {
    console.error('off-campus insert failed', e);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.put('/api/off-campus-applications/:id', async (req, res) => {
  const { status } = req.body ?? {};
  try {
    const db = await getDb();
    const result = await offCampusApps(db).updateOne(
      { _id: req.params.id, student_id: req.body?.student_id },
      { $set: { status, updated_at: new Date().toISOString() } },
    );
    if (!result.matchedCount) return res.status(404).json({ error: 'Record not found.' });
    return res.json({ ok: true });
  } catch (e) {
    console.error('off-campus update failed', e);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.delete('/api/off-campus-applications/:id', async (req, res) => {
  const studentId = req.query.student_id;
  try {
    const db = await getDb();
    const result = await offCampusApps(db).deleteOne({
      _id: req.params.id,
      student_id: typeof studentId === 'string' ? studentId : '',
    });
    if (!result.deletedCount) return res.status(404).json({ error: 'Record not found.' });
    return res.json({ ok: true });
  } catch (e) {
    console.error('off-campus delete failed', e);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// ---------- admin writes ----------

function requireAdminBody(body: unknown): asserts body is { userId: string } {
  const b = body as { userId?: string } | null;
  if (!b || typeof b.userId !== 'string') {
    throw new Error('Not authorized');
  }
}

app.post('/api/companies', async (req, res) => {
  try {
    requireAdminBody(req.body);
    const db = await getDb();
    const actor = await users(db).findOne({ _id: req.body.userId });
    if (!actor || actor.role !== 'placement_admin') return res.status(403).json({ error: 'Not authorized.' });

    const { company_name, tier, job_role, job_description, eligibility_cgpa, drive_date, is_active } = req.body;
    const parsedCgpa = Number(eligibility_cgpa);
    if (typeof company_name !== 'string' || typeof drive_date !== 'string' || !drive_date ||
      Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
      return res.status(400).json({ error: 'Invalid company details.' });
    }
    const doc = {
      _id: newId(),
      company_name: company_name.trim(),
      tier: tier ?? 'mass',
      job_role: String(job_role ?? '').trim(),
      job_description: String(job_description ?? '').trim(),
      eligibility_cgpa: parsedCgpa,
      drive_date,
      is_active: Boolean(is_active),
      created_by: actor._id,
      created_at: new Date().toISOString(),
    };
    await companies(db).insertOne(doc);
    return res.json({ ok: true });
  } catch (e) {
    console.error('company insert failed', e);
    return res.status(500).json({ error: 'Could not add the company. Please try again.' });
  }
});

app.put('/api/companies/:id', async (req, res) => {
  try {
    requireAdminBody(req.body);
    const db = await getDb();
    const actor = await users(db).findOne({ _id: req.body.userId });
    if (!actor || actor.role !== 'placement_admin') return res.status(403).json({ error: 'Not authorized.' });

    const { company_name, tier, job_role, job_description, eligibility_cgpa, drive_date, is_active } = req.body;
    const parsedCgpa = Number(eligibility_cgpa);
    const set: Record<string, unknown> = {};
    if (typeof company_name === 'string') set.company_name = company_name.trim();
    if (typeof tier === 'string') set.tier = tier;
    if (typeof job_role === 'string') set.job_role = job_role.trim();
    if (typeof job_description === 'string') set.job_description = job_description.trim();
    if (!Number.isNaN(parsedCgpa)) set.eligibility_cgpa = parsedCgpa;
    if (typeof drive_date === 'string' && drive_date) set.drive_date = drive_date;
    if (typeof is_active === 'boolean') set.is_active = is_active;

    const result = await companies(db).updateOne({ _id: req.params.id }, { $set: set });
    if (!result.matchedCount) return res.status(404).json({ error: 'Company not found.' });
    return res.json({ ok: true });
  } catch (e) {
    console.error('company update failed', e);
    return res.status(500).json({ error: 'Could not update the company. Please try again.' });
  }
});

app.put('/api/campus-applications/:id', async (req, res) => {
  try {
    requireAdminBody(req.body);
    const db = await getDb();
    const actor = await users(db).findOne({ _id: req.body.userId });
    if (!actor || actor.role !== 'placement_admin') return res.status(403).json({ error: 'Not authorized.' });

    const { status, offer_letter_url } = req.body as { status?: CampusAppDoc['status']; offer_letter_url?: string | null };
    const set: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (status) set.status = status;
    if (offer_letter_url !== undefined) set.offer_letter_url = offer_letter_url;

    const result = await campusApps(db).updateOne({ _id: req.params.id }, { $set: set });
    if (!result.matchedCount) return res.status(404).json({ error: 'Application not found.' });

    if (status) {
      const app = await campusApps(db).findOne({ _id: req.params.id });
      if (app) {
        const acceptedCount = await campusApps(db).countDocuments({
          student_id: app.student_id, status: 'accepted',
        });
        await users(db).updateOne(
          { _id: app.student_id },
          { $set: { placement_status: acceptedCount > 0 ? 'placed' : 'unplaced' } },
        );
      }
    }
    return res.json({ ok: true });
  } catch (e) {
    console.error('campus app update failed', e);
    return res.status(500).json({ error: 'Could not update the application. Please try again.' });
  }
});

app.delete('/api/off-campus-applications-admin/:id', async (req, res) => {
  try {
    requireAdminBody(req.body);
    const db = await getDb();
    const actor = await users(db).findOne({ _id: req.body.userId });
    if (!actor || actor.role !== 'placement_admin') return res.status(403).json({ error: 'Not authorized.' });
    const result = await offCampusApps(db).deleteOne({ _id: req.params.id });
    if (!result.deletedCount) return res.status(404).json({ error: 'Record not found.' });
    return res.json({ ok: true });
  } catch (e) {
    console.error('off-campus admin delete failed', e);
    return res.status(500).json({ error: 'Could not remove the record. Please try again.' });
  }
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`API server listening on port ${port}`);
});

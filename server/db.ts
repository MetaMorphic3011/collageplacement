import { MongoClient, Db, Collection } from 'mongodb';
import bcrypt from 'bcryptjs';

let client: MongoClient | null = null;
let dbInstance: Db | null = null;

export interface UserDoc {
  _id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: 'student' | 'placement_admin' | 'management';
  // student-only fields
  course?: string;
  branch?: string;
  section?: string;
  cgpa?: number;
  registration_no?: string | null;
  phone?: string | null;
  placement_status?: 'unplaced' | 'placed';
  created_at: string;
}

export interface CompanyDoc {
  _id: string;
  company_name: string;
  tier: 'mass' | 'core' | 'dream';
  job_role: string;
  job_description: string;
  eligibility_cgpa: number;
  drive_date: string;
  is_active: boolean;
  created_by: string;
  created_at: string;
}

export interface CampusAppDoc {
  _id: string;
  student_id: string;
  company_id: string;
  status: 'applied' | 'shortlisted' | 'selected' | 'offer_received' | 'accepted' | 'rejected';
  offer_letter_url: string | null;
  applied_at: string;
  updated_at: string;
}

export interface OffCampusAppDoc {
  _id: string;
  student_id: string;
  company_name: string;
  job_role: string;
  status: 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';
  notes: string;
  applied_at: string;
  updated_at: string;
}

export function mongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  return uri;
}

export async function getDb(): Promise<Db> {
  if (dbInstance) return dbInstance;
  client = new MongoClient(mongoUri(), { serverSelectionTimeoutMS: 15000 });
  await client.connect();
  dbInstance = client.db('placement');
  await ensureIndexes(dbInstance);
  return dbInstance;
}

async function ensureIndexes(db: Db): Promise<void> {
  await db.collection<UserDoc>('users').createIndex({ email: 1 }, { unique: true });
  await db.collection<CampusAppDoc>('campus_applications').createIndex({ student_id: 1, company_id: 1 }, { unique: true });
}

export function users(db: Db): Collection<UserDoc> {
  return db.collection<UserDoc>('users');
}

export function companies(db: Db): Collection<CompanyDoc> {
  return db.collection<CompanyDoc>('placement_companies');
}

export function campusApps(db: Db): Collection<CampusAppDoc> {
  return db.collection<CampusAppDoc>('campus_applications');
}

export function offCampusApps(db: Db): Collection<OffCampusAppDoc> {
  return db.collection<OffCampusAppDoc>('off_campus_applications');
}

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10);
}

export function verifyPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash);
}

export function newId(): string {
  return globalThis.crypto.randomUUID();
}

/** Business rules enforced server-side, mirroring the old DB triggers. */
export async function checkCampusRules(
  db: Db,
  studentId: string,
  companyId: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const company = await companies(db).findOne({ _id: companyId });
  if (!company) return { ok: false, reason: 'This drive does not exist.' };

  const student = await users(db).findOne({ _id: studentId });
  if (!student) return { ok: false, reason: 'Student record not found.' };

  const existing = await campusApps(db).findOne({ student_id: studentId, company_id: companyId });
  if (existing) return { ok: false, reason: 'You have already applied to this drive.' };

  const accepted = await campusApps(db).countDocuments({ student_id: studentId, status: 'accepted' });
  if (accepted >= 2) {
    return { ok: false, reason: 'You have accepted 2 on-campus offers — campus applications are closed for you.' };
  }

  const rank: Record<string, number> = { mass: 1, core: 2, dream: 3 };
  const held = await campusApps(db)
    .find({ student_id: studentId, status: { $in: ['selected', 'offer_received', 'accepted'] } })
    .toArray();
  const companyById = new Map<string, string>();
  for (const c of await companies(db).find({}).toArray()) companyById.set(c._id, c.tier);
  const myRank = rank[company.tier];
  for (const h of held) {
    const t = companyById.get(h.company_id);
    if (t && rank[t] > myRank) {
      return { ok: false, reason: 'You hold a higher-tier offer, so this lower-tier drive is not open to you.' };
    }
  }

  if (student.cgpa !== undefined && student.cgpa < company.eligibility_cgpa) {
    return { ok: false, reason: `Eligibility: minimum CGPA ${company.eligibility_cgpa} required.` };
  }

  return { ok: true };
}

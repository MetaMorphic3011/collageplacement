import 'dotenv/config';
import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';

const MONGODB_URI = process.env.MONGODB_URI!;

const STUDENT_PW = 'Student@123';
const PLAINTEXT: Record<string, string> = {
  'bajethaparthik030330@gmail.com': 'Parthik3011@',
  'admin@placement.edu': 'Admin@123',
  'principal@college.edu': 'Mgmt@123',
};

const students = [
  { id: '025bbe35-1081-4d74-920a-5f016e348403', full_name: 'Priya Reddy', email: 'priya.reddy@college.edu', cgpa: 8, registration_no: 'PRIYA.REDDY', placement_status: 'unplaced' },
  { id: '4d3f3fa2-34de-4377-99a9-c46a36b03357', full_name: 'Vikram Singh', email: 'vikram.singh@college.edu', cgpa: 8, registration_no: 'VIKRAM.SINGH', placement_status: 'unplaced' },
  { id: '5989f143-c4f7-4300-a56b-6ad461272b17', full_name: 'Karan Mehta', email: 'karan.mehta@college.edu', cgpa: 8, registration_no: 'KARAN.MEHTA', placement_status: 'unplaced' },
  { id: '70c2516c-1dcd-4b90-bd19-4b8e05b0d45a', full_name: 'Ananya Iyer', email: 'ananya.iyer@college.edu', cgpa: 8, registration_no: 'ANANYA.IYER', placement_status: 'unplaced' },
  { id: 'c8baa505-c94b-488f-aed5-6cc258dac152', full_name: 'Rohan Kumar', email: 'rohan.kumar@college.edu', cgpa: 8, registration_no: 'ROHAN.KUMAR', placement_status: 'unplaced' },
  { id: 'faa8415f-6883-4668-82e5-a557c1a4fd66', full_name: 'Ishita Bose', email: 'ishita.bose@college.edu', cgpa: 8, registration_no: 'ISHITA.BOSE', placement_status: 'unplaced' },
  { id: '9abccbd9-a76c-4914-b4a0-2dc085eae18e', full_name: 'Aarav Sharma', email: 'aarav.sharma@college.edu', cgpa: 8, registration_no: 'AARAV.SHARMA', placement_status: 'placed' },
  { id: 'c30daaaf-3fae-4573-b1be-94ceb16b6f88', full_name: 'Sneha Nair', email: 'sneha.nair@college.edu', cgpa: 8, registration_no: 'SNEHA.NAIR', placement_status: 'placed' },
];

const staff = [
  { id: 'aad22c87-f96a-45ed-b14c-19407f9a9213', email: 'principal@college.edu', full_name: 'College Principal', role: 'management' },
  { id: '16ab4868-172c-4f2c-806b-daa5c2dfa77b', email: 'admin@placement.edu', full_name: 'Placement Officer', role: 'placement_admin' },
  { id: '8a5fc872-940f-441a-9b3c-239df6a8a21e', email: 'bajethaparthik030330@gmail.com', full_name: 'Parthik Bajetha', role: 'placement_admin' },
];

const companySeed = [
  { id: '7f9f5a4c-3f0e-46be-b4c0-79f2a12833c7', company_name: 'Infosys', tier: 'mass', job_role: 'Systems Engineer', job_description: 'Entry-level software engineer roles across service lines. 2-year service agreement.', eligibility_cgpa: 6.5, drive_date: '2026-12-05', is_active: true, created_by: '16ab4868-172c-4f2c-806b-daa5c2dfa77b' },
  { id: 'cede3454-1406-4597-8c96-485a302357ec', company_name: 'Wipro', tier: 'mass', job_role: 'Project Engineer', job_description: 'Cloud and infrastructure services hiring. Group discussion plus two technical rounds.', eligibility_cgpa: 6, drive_date: '2026-12-08', is_active: true, created_by: '16ab4868-172c-4f2c-806b-daa5c2dfa77b' },
  { id: '04e2e376-d663-41ce-8f1d-703dcb340ce8', company_name: 'Siemens', tier: 'core', job_role: 'Graduate Engineer Trainee', job_description: 'Industrial automation and embedded systems development for manufacturing clients.', eligibility_cgpa: 7.5, drive_date: '2026-12-18', is_active: true, created_by: '16ab4868-172c-4f2c-806b-daa5c2dfa77b' },
  { id: '21b4f1ff-93e0-42f4-825b-52c4691b48ca', company_name: 'L&T Technology', tier: 'core', job_role: 'Associate Software Engineer', job_description: 'Product engineering across transportation and industrial domains.', eligibility_cgpa: 7, drive_date: '2026-12-20', is_active: true, created_by: '16ab4868-172c-4f2c-806b-daa5c2dfa77b' },
  { id: 'e1a467a3-a303-46f2-af7a-b1772a560dd1', company_name: 'Google', tier: 'dream', job_role: 'Software Engineer', job_description: 'Site reliability and product engineering roles. Highly competitive interviews.', eligibility_cgpa: 8.5, drive_date: '2027-01-10', is_active: true, created_by: '16ab4868-172c-4f2c-806b-daa5c2dfa77b' },
  { id: '683a0627-bcef-4c4e-9e8e-f54e8e8f0530', company_name: 'Microsoft', tier: 'dream', job_role: 'Software Engineer', job_description: 'Cloud and AI product teams. Multiple interview rounds including system design.', eligibility_cgpa: 8, drive_date: '2027-01-15', is_active: true, created_by: '16ab4868-172c-4f2c-806b-daa5c2dfa77b' },
];

const campus = [
  { id: 'ffb9f9bd-9623-4942-a55c-ca762c33c505', student_id: '9abccbd9-a76c-4914-b4a0-2dc085eae18e', company_id: '04e2e376-d663-41ce-8f1d-703dcb340ce8', status: 'applied', offer_letter_url: null },
  { id: '31ab48a2-47c4-44f4-a94b-78966c2df826', student_id: '9abccbd9-a76c-4914-b4a0-2dc085eae18e', company_id: 'e1a467a3-a303-46f2-af7a-b1772a560dd1', status: 'accepted', offer_letter_url: 'https://example.com/letters/aarav-google.pdf' },
  { id: '593b5fa6-6e83-4e8c-bea3-9f69ccd340d8', student_id: 'c30daaaf-3fae-4573-b1be-94ceb16b6f88', company_id: '04e2e376-d663-41ce-8f1d-703dcb340ce8', status: 'offer_received', offer_letter_url: 'https://example.com/letters/sneha-siemens.pdf' },
  { id: '515440c1-4448-4d15-aba0-11a39fc7be54', student_id: 'c8baa505-c94b-488f-aed5-6cc258dac152', company_id: 'cede3454-1406-4597-8c96-485a302357ec', status: 'shortlisted', offer_letter_url: null },
  { id: '7c83aea5-8b6d-43a4-8ef6-92d56b6e60b4', student_id: 'faa8415f-6883-4668-82e5-a557c1a4fd66', company_id: '21b4f1ff-93e0-42f4-825b-52c4691b48ca', status: 'applied', offer_letter_url: null },
];

const offcampus = [
  { id: '160f3242-bd1f-4c9a-b7ff-8c2b78d9eacb', student_id: '70c2516c-1dcd-4b90-bd19-4b8e05b0d45a', company_name: 'Deloitte', job_role: 'Business Analyst', status: 'applied' },
  { id: '3d9f48f6-f722-437d-9d96-0ab830c31332', student_id: '5989f143-c4f7-4300-a56b-6ad461272b17', company_name: 'Tata Projects', job_role: 'Site Engineer', status: 'applied' },
  { id: '5d7ccd58-ff61-4f2a-8fa6-77e590b3fe8f', student_id: '025bbe35-1081-4d74-920a-5f016e348403', company_name: 'Zoho', job_role: 'Member Technical', status: 'applied' },
];

async function main() {
  const mongo = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
  await mongo.connect();
  const db = mongo.db('placement');
  console.log('connected to Atlas, db:', db.databaseName);

  const userDocs = [];
  const now = new Date().toISOString();
  for (const s of students) {
    userDocs.push({
      _id: s.id,
      email: s.email,
      password_hash: bcrypt.hashSync(PLAINTEXT[s.email] ?? STUDENT_PW, 10),
      full_name: s.full_name,
      role: 'student',
      course: 'B.Tech',
      branch: 'Computer Science',
      section: 'A',
      cgpa: s.cgpa,
      registration_no: s.registration_no,
      phone: null,
      placement_status: s.placement_status,
      created_at: now,
    });
  }
  for (const st of staff) {
    userDocs.push({
      _id: st.id,
      email: st.email,
      password_hash: bcrypt.hashSync(PLAINTEXT[st.email] ?? 'ChangeMe@123', 10),
      full_name: st.full_name,
      role: st.role,
      created_at: now,
    });
  }

  await db.collection('users').deleteMany({});
  await db.collection('users').insertMany(userDocs);
  console.log('users inserted:', userDocs.length);

  await db.collection('placement_companies').deleteMany({});
  await db.collection('placement_companies').insertMany(companySeed.map(({ id, ...rest }) => ({ _id: id, ...rest, created_at: now })));
  console.log('companies inserted:', companySeed.length);

  await db.collection('campus_applications').deleteMany({});
  await db.collection('campus_applications').insertMany(
    campus.map(({ id, ...rest }) => ({ _id: id, ...rest, applied_at: now, updated_at: now })),
  );
  console.log('campus applications inserted:', campus.length);

  await db.collection('off_campus_applications').deleteMany({});
  await db.collection('off_campus_applications').insertMany(
    offcampus.map(({ id, ...rest }) => ({ _id: id, ...rest, notes: '', applied_at: now, updated_at: now })),
  );
  console.log('off-campus applications inserted:', offcampus.length);

  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('campus_applications').createIndex({ student_id: 1, company_id: 1 }, { unique: true });

  await mongo.close();
  console.log('MIGRATION COMPLETE');
}

main().catch((e) => {
  console.error('MIGRATION FAILED:', e);
  process.exit(1);
});

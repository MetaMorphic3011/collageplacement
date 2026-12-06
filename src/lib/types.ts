export type Tier = 'mass' | 'core' | 'dream';

export type CampusStatus =
  | 'applied'
  | 'shortlisted'
  | 'selected'
  | 'offer_received'
  | 'accepted'
  | 'rejected';

export type OffCampusStatus = 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';

export type StaffRole = 'placement_admin' | 'management';

export interface Student {
  id: string;
  full_name: string;
  email: string;
  course: string;
  branch: string;
  section: string;
  cgpa: number;
  registration_no: string | null;
  phone: string | null;
  placement_status: 'unplaced' | 'placed';
  created_at?: string;
  updated_at?: string;
}

export interface Company {
  id: string;
  company_name: string;
  tier: Tier;
  job_role: string;
  job_description: string;
  eligibility_cgpa: number;
  drive_date: string;
  is_active: boolean;
  created_by: string;
}

export interface CampusApplication {
  id: string;
  student_id: string;
  company_id: string;
  status: CampusStatus;
  offer_letter_url: string | null;
  applied_at: string;
  updated_at: string;
}

export interface OffCampusApplication {
  id: string;
  student_id: string;
  company_name: string;
  job_role: string;
  status: OffCampusStatus;
  applied_at: string;
  notes: string;
}

export const TIER_LABELS: Record<Tier, string> = {
  mass: 'Mass Recruiter · Tier 1',
  core: 'Core Company · Tier 2',
  dream: 'Dream Company · Tier 3',
};

export const TIER_SHORT: Record<Tier, string> = {
  mass: 'Mass Recruiter',
  core: 'Core Company',
  dream: 'Dream Company',
};

export const CAMPUS_STATUSES: CampusStatus[] = [
  'applied',
  'shortlisted',
  'selected',
  'offer_received',
  'accepted',
  'rejected',
];

export const OFF_STATUSES: OffCampusStatus[] = ['saved', 'applied', 'interview', 'offer', 'rejected'];

export const TIERS: Tier[] = ['mass', 'core', 'dream'];

export const COURSES = ['B.Tech', 'M.Tech', 'MBA', 'MCA'];

export const BRANCHES = [
  'Computer Science',
  'Information Technology',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical',
  'Civil',
  'Business Administration',
];

export const SECTIONS = ['A', 'B', 'C'];

export function statusLabel(status: string): string {
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

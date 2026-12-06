import { api } from './api';
import type { CampusApplication, Company, OffCampusApplication, Student } from './types';

export async function fetchCompanies(includeInactive = false): Promise<Company[]> {
  const rows = await api.fetchCompanies(includeInactive);
  return rows as unknown as Company[];
}

export async function fetchAllCompanies(): Promise<Company[]> {
  return fetchCompanies(true);
}

export async function fetchStudents(): Promise<Student[]> {
  const rows = await api.fetchStudents();
  return rows.map((u) => ({
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    course: u.course ?? '',
    branch: u.branch ?? '',
    section: u.section ?? '',
    cgpa: u.cgpa ?? 0,
    registration_no: u.registration_no ?? null,
    phone: u.phone ?? null,
    placement_status: u.placement_status ?? 'unplaced',
  }));
}

export async function fetchStudentById(id: string): Promise<Student | null> {
  const rows = await fetchStudents();
  return rows.find((s) => s.id === id) ?? null;
}

export async function fetchCampusApps(): Promise<CampusApplication[]> {
  const rows = await api.fetchCampusApps();
  return rows as unknown as CampusApplication[];
}

export async function fetchOffCampusApps(): Promise<OffCampusApplication[]> {
  const rows = await api.fetchOffCampusApps();
  return rows as unknown as OffCampusApplication[];
}

export function friendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('2 on-campus offers')) return 'You have already accepted 2 on-campus offers.';
  if (raw.includes('higher-tier')) return 'You hold a higher-tier offer, so this lower-tier drive is closed to you.';
  if (raw.includes('already applied')) return 'You have already applied to this drive.';
  return 'Something went wrong. Please try again.';
}

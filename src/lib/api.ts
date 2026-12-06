/**
 * Browser-side API client. The app now stores all data in MongoDB Atlas,
 * reached through the API server in /server (which holds the connection).
 */

const BASE = '/api';

export interface ApiUser {
  id: string;
  email: string;
  full_name: string;
  role: 'student' | 'placement_admin' | 'management';
  course?: string;
  branch?: string;
  section?: string;
  cgpa?: number;
  registration_no?: string | null;
  phone?: string | null;
  placement_status?: 'unplaced' | 'placed';
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((body as { error?: string }).error ?? 'Something went wrong. Please try again.');
  }
  return body as T;
}

export const api = {
  signIn: (email: string, password: string) =>
    request<{ user: ApiUser }>('/auth/signin', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  signUp: (payload: {
    email: string;
    password: string;
    full_name: string;
    course: string;
    branch: string;
    section: string;
    cgpa: number;
    phone: string;
  }) =>
    request<{ user: ApiUser }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  changePassword: (email: string, currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ email, currentPassword, newPassword }),
    }),

  updateProfile: (payload: {
    userId: string;
    full_name: string;
    course: string;
    branch: string;
    section: string;
    cgpa: number;
    phone: string;
  }) =>
    request<{ user: ApiUser }>('/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  fetchCompanies: (includeInactive: boolean) =>
    request<Record<string, unknown>[]>(`/companies?all=${includeInactive ? 'true' : 'false'}`),

  fetchStudents: () => request<ApiUser[]>('/students'),

  fetchCampusApps: () => request<Record<string, unknown>[]>('/campus-applications'),

  fetchOffCampusApps: () => request<Record<string, unknown>[]>('/off-campus-applications'),

  createCampusApplication: (student_id: string, company_id: string) =>
    request<{ ok: boolean }>('/campus-applications', {
      method: 'POST',
      body: JSON.stringify({ student_id, company_id }),
    }),

  updateCampusApplication: (id: string, userId: string, payload: { status?: string; offer_letter_url?: string | null }) =>
    request<{ ok: boolean }>(`/campus-applications/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ userId, ...payload }),
    }),

  createOffCampusApplication: (payload: { student_id: string; company_name: string; job_role: string }) =>
    request<{ ok: boolean }>('/off-campus-applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOffCampusApplication: (id: string, student_id: string, status: string) =>
    request<{ ok: boolean }>(`/off-campus-applications/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ student_id, status }),
    }),

  deleteOffCampusApplication: (id: string, student_id: string) =>
    request<{ ok: boolean }>(`/off-campus-applications/${id}?student_id=${encodeURIComponent(student_id)}`, {
      method: 'DELETE',
    }),

  createCompany: (userId: string, payload: Record<string, unknown>) =>
    request<{ ok: boolean }>('/companies', {
      method: 'POST',
      body: JSON.stringify({ userId, ...payload }),
    }),

  updateCompany: (id: string, userId: string, payload: Record<string, unknown>) =>
    request<{ ok: boolean }>(`/companies/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ userId, ...payload }),
    }),

  deleteOffCampusAsAdmin: (id: string, userId: string) =>
    request<{ ok: boolean }>(`/off-campus-applications-admin/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ userId }),
    }),
};

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from './api';
import type { ApiUser } from './api';
import type { StaffRole, Student } from './types';

export type Role = 'student' | StaffRole;

export interface AppSession {
  role: Role;
  userId: string;
  name: string;
  email: string;
  student?: Student;
}

interface AuthContextValue {
  session: AppSession | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshStudent: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SESSION_KEY = 'placement_session';

function userToStudent(u: ApiUser): Student {
  return {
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
  };
}

function toSession(u: ApiUser): AppSession {
  if (u.role === 'placement_admin' || u.role === 'management') {
    return { role: u.role, userId: u.id, name: u.full_name, email: u.email };
  }
  return { role: 'student', userId: u.id, name: u.full_name, email: u.email, student: userToStudent(u) };
}

function loadStoredSession(): AppSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { user: ApiUser };
    return parsed.user ? toSession(parsed.user) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AppSession | null>(() => loadStoredSession());
  const [loading] = useState(false);

  const signOut = useCallback(async () => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
  }, []);

  const refreshStudent = useCallback(async () => {
    setSession((current) => {
      if (!current || current.role !== 'student') return current;
      void (async () => {
        try {
          const students = await api.fetchStudents();
          const mine = students.find((s) => s.id === current.userId);
          if (mine) {
            setSession((s) => (s ? { ...s, student: userToStudent(mine) } : s));
          }
        } catch {
          // keep the current snapshot if the refresh fails
        }
      })();
      return current;
    });
  }, []);

  // Persist session so a page reload keeps you signed in.
  useEffect(() => {
    if (session) {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ user: { id: session.userId, email: session.email, full_name: session.name, role: session.role } }),
      );
    }
  }, [session]);

  return (
    <AuthContext.Provider value={{ session, loading, signOut, refreshStudent }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export async function signInWithPassword(email: string, password: string): Promise<AppSession> {
  const { user } = await api.signIn(email, password);
  const session = toSession(user);
  localStorage.setItem(SESSION_KEY, JSON.stringify({ user }));
  return session;
}

export async function signUpStudent(payload: {
  full_name: string;
  email: string;
  course: string;
  branch: string;
  section: string;
  cgpa: number;
  phone: string;
  password: string;
}): Promise<void> {
  await api.signUp({
    full_name: payload.full_name.trim(),
    email: payload.email.trim().toLowerCase(),
    course: payload.course,
    branch: payload.branch,
    section: payload.section,
    cgpa: payload.cgpa,
    phone: payload.phone.trim(),
    password: payload.password,
  });
}

export function authErrorMessage(_err: unknown): string {
  return 'Could not sign you in. Please try again.';
}

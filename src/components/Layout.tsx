import { useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth';
import type { Role } from '../lib/auth';
import { cx } from '../lib/utils';
import {
  LayoutDashboard,
  LogOut,
  Building2,
  Users,
  GraduationCap,
  FileText,
  Globe,
  ClipboardList,
  Search,
  BarChart3,
  Briefcase,
  Mailbox,
} from 'lucide-react';

interface NavItem {
  key: string;
  label: string;
  icon: ReactNode;
}

const NAV: Record<Role, NavItem[]> = {
  student: [
    { key: 'drives', label: 'Recruitment Drives', icon: <Briefcase className="h-4 w-4" /> },
    { key: 'tracker', label: 'Placement Tracker', icon: <ClipboardList className="h-4 w-4" /> },
    { key: 'offcampus', label: 'Off-Campus Applications', icon: <Globe className="h-4 w-4" /> },
    { key: 'profile', label: 'My Profile', icon: <Users className="h-4 w-4" /> },
    { key: 'policy', label: 'Placement Policy', icon: <FileText className="h-4 w-4" /> },
  ],
  placement_admin: [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'companies', label: 'Company Management', icon: <Building2 className="h-4 w-4" /> },
    { key: 'candidates', label: 'Candidate Search', icon: <Search className="h-4 w-4" /> },
    { key: 'offers', label: 'Status & Offers', icon: <Mailbox className="h-4 w-4" /> },
    { key: 'offcampus', label: 'Off-Campus Review', icon: <Globe className="h-4 w-4" /> },
    { key: 'policy', label: 'Placement Policy', icon: <FileText className="h-4 w-4" /> },
  ],
  management: [
    { key: 'overview', label: 'Oversight', icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'records', label: 'Student Records', icon: <Search className="h-4 w-4" /> },
    { key: 'analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { key: 'policy', label: 'Placement Policy', icon: <FileText className="h-4 w-4" /> },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  student: 'Student Portal',
  placement_admin: 'Placement Department',
  management: 'College Management',
};

export function Layout({
  active,
  onNavigate,
  children,
}: {
  active: string;
  onNavigate: (key: string) => void;
  children: ReactNode;
}) {
  const { session, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  if (!session) return null;

  const items = NAV[session.role];
  const initials = session.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              <LayoutDashboard className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-maroon-800 text-cream-50">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-slate-900">College Placement System</p>
                <p className="text-xs text-slate-400">{ROLE_LABEL[session.role]}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-900">{session.name}</p>
              <p className="text-xs text-slate-400">{session.email}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
              {initials}
            </div>
            <button
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6">
        <aside
          className={cx(
            'fixed inset-x-4 top-20 z-30 rounded-xl border border-slate-200 bg-white p-2 shadow-lg lg:static lg:block lg:h-fit lg:w-60 lg:shrink-0 lg:border lg:shadow-none',
            sidebarOpen ? 'block' : 'hidden',
          )}
        >
          <nav className="space-y-1">
            {items.map((item) => (
              <button
                key={item.key}
                onClick={() => {
                  onNavigate(item.key);
                  setSidebarOpen(false);
                }}
                className={cx(
                  'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active === item.key
                    ? 'bg-maroon-50 text-maroon-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 animate-fade-up">{children}</main>
      </div>
    </div>
  );
}

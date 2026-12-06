import { useEffect, useState } from 'react';
import { fetchCampusApps, fetchCompanies, fetchOffCampusApps, fetchStudents } from '../../lib/data';
import { Alert, Card, PageHeader, StatCard } from '../ui';
import { BarChart, TierBadge } from '../charts';
import { Building2, Users, Briefcase, Globe } from 'lucide-react';
import { formatDate } from '../../lib/utils';
import type { CampusApplication, Company, OffCampusApplication, Student } from '../../lib/types';

export function AdminDashboard() {
  const [students, setStudents] = useState<Student[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [campusApps, setCampusApps] = useState<CampusApplication[]>([]);
  const [offApps, setOffApps] = useState<OffCampusApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [s, c, ca, oa] = await Promise.all([
          fetchStudents(),
          fetchCompanies(),
          fetchCampusApps(),
          fetchOffCampusApps(),
        ]);
        setStudents(s);
        setCompanies(c);
        setCampusApps(ca);
        setOffApps(oa);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const placed = students.filter((s) => s.placement_status === 'placed').length;
  const rate = students.length ? Math.round((placed / students.length) * 100) : 0;
  const active = companies.filter((c) => c.is_active);
  const upcoming = active
    .slice()
    .sort((a, b) => a.drive_date.localeCompare(b.drive_date))
    .slice(0, 5);

  const branchData = Array.from(new Set(students.map((s) => s.branch))).map((branch) => {
    const inBranch = students.filter((s) => s.branch === branch);
    return {
      label: branch,
      placed: inBranch.filter((s) => s.placement_status === 'placed').length,
      unplaced: inBranch.filter((s) => s.placement_status === 'unplaced').length,
    };
  });

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Live snapshot of the placement season." />
      {error && <div className="mb-4"><Alert kind="error" message={error} /></div>}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading dashboard…</p>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={<Users className="h-5 w-5" />} label="Registered Students" value={students.length} accent="bg-maroon-50 text-maroon-700" />
            <StatCard icon={<Building2 className="h-5 w-5" />} label="Active Drives" value={active.length} accent="bg-sky-50 text-sky-700" />
            <StatCard icon={<Briefcase className="h-5 w-5" />} label="Campus Applications" value={campusApps.length} accent="bg-amber-50 text-amber-700" />
            <StatCard icon={<Globe className="h-5 w-5" />} label="Off-Campus Logs" value={offApps.length} accent="bg-emerald-50 text-emerald-700" />
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <Card className="p-5 lg:col-span-2">
              <h2 className="mb-4 font-semibold text-slate-900">Placement Rate</h2>
              <div className="flex items-center gap-5">
                <div className="relative h-28 w-28 shrink-0">
                  <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e2e8f0" strokeWidth="3.5" />
                    <circle
                      cx="18" cy="18" r="15.9" fill="none" stroke="#801818" strokeWidth="3.5"
                      strokeDasharray={`${rate} 100`} strokeLinecap="round"
                      className="transition-all duration-700"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center text-xl font-semibold text-slate-900">{rate}%</div>
                </div>
                <div className="text-sm">
                  <p className="text-2xl font-semibold text-slate-900">{placed}<span className="text-base font-normal text-slate-400"> / {students.length}</span></p>
                  <p className="text-slate-500">students placed</p>
                </div>
              </div>
            </Card>

            <Card className="p-5 lg:col-span-3">
              <h2 className="mb-4 font-semibold text-slate-900">Placed vs Unplaced by Branch</h2>
              <BarChart data={branchData} />
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-slate-900">Upcoming Drives</h2>
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No active drives scheduled.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcoming.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-maroon-50 text-sm font-semibold text-maroon-700">
                        {c.company_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{c.company_name}</p>
                        <p className="text-xs text-slate-400">{c.job_role}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <TierBadge tier={c.tier} />
                      <span className="text-sm text-slate-500">{formatDate(c.drive_date)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

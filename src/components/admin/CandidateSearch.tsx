import { useEffect, useMemo, useState } from 'react';
import { fetchCampusApps, fetchCompanies, fetchStudents, friendlyError } from '../../lib/data';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Alert, Badge, Card, EmptyState, PageHeader } from '../ui';
import { TierBadge } from '../charts';
import { statusStyle } from '../../lib/utils';
import { CAMPUS_STATUSES, statusLabel } from '../../lib/types';
import type { CampusApplication, Company, Student } from '../../lib/types';
import { Search, Users } from 'lucide-react';

export function CandidateSearch() {
  const { session } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [apps, setApps] = useState<CampusApplication[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [branch, setBranch] = useState('all');
  const [onlyUnplaced, setOnlyUnplaced] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [s, a, c] = await Promise.all([fetchStudents(), fetchCampusApps(), fetchCompanies()]);
        setStudents(s);
        setApps(a);
        setCompanies(c);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load students.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const branches = useMemo(() => Array.from(new Set(students.map((s) => s.branch))).sort(), [students]);
  const companyById = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const reg = (s.registration_no ?? '').toLowerCase();
      if (q && !s.full_name.toLowerCase().includes(q) && !s.email.toLowerCase().includes(q) && !reg.includes(q)) return false;
      if (branch !== 'all' && s.branch !== branch) return false;
      if (onlyUnplaced && s.placement_status === 'placed') return false;
      return true;
    });
  }, [students, query, branch, onlyUnplaced]);

  async function updateStatus(app: CampusApplication, status: string) {
    setError('');
    try {
      await api.updateCampusApplication(app.id, session!.userId, { status });
      setApps(await fetchCampusApps());
      setStudents(await fetchStudents());
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  return (
    <div>
      <PageHeader title="Candidate Search" subtitle="Find students by name, email, registration number or branch." />
      {error && <div className="mb-4"><Alert kind="error" message={error} /></div>}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-maroon-700 focus:ring-2 focus:ring-maroon-700/20"
            placeholder="Search by name, email or registration number…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={branch} onChange={(e) => setBranch(e.target.value)}>
          <option value="all">All branches</option>
          {branches.map((b) => <option key={b}>{b}</option>)}
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" className="h-4 w-4 accent-maroon-700" checked={onlyUnplaced} onChange={(e) => setOnlyUnplaced(e.target.checked)} />
          Unplaced only
        </label>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading students…</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title="No students match" hint="Adjust the search or filters." />
      ) : (
        <div className="space-y-4">
          {rows.map((s) => {
            const myApps = apps.filter((a) => a.student_id === s.id);
            return (
              <Card key={s.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-maroon-50 text-sm font-semibold text-maroon-700">
                      {s.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{s.full_name}</p>
                      <p className="text-xs text-slate-400">
                        {s.email}
                        {s.registration_no && <> · Reg. No. {s.registration_no}</>}
                        {s.phone && <> · {s.phone}</>}
                      </p>
                      <p className="text-xs text-slate-400">{s.course} · {s.branch} · Sec {s.section} · CGPA {s.cgpa}</p>
                    </div>
                  </div>
                  <Badge className={s.placement_status === 'placed' ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : 'bg-slate-100 text-slate-600 ring-slate-500/20'}>
                    {s.placement_status === 'placed' ? 'Placed' : 'Unplaced'}
                  </Badge>
                </div>

                {myApps.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                    {myApps.map((a) => {
                      const company = companyById.get(a.company_id);
                      return (
                        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-800">{company?.company_name ?? 'Company'}</span>
                            {company && <TierBadge tier={company.tier} />}
                            <Badge className={statusStyle(a.status)}>{statusLabel(a.status)}</Badge>
                          </div>
                          <select
                            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                            value={a.status}
                            onChange={(e) => { void updateStatus(a, e.target.value); }}
                          >
                            {CAMPUS_STATUSES.map((st) => <option key={st} value={st}>{statusLabel(st)}</option>)}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}
                {myApps.length === 0 && (
                  <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-400">No campus applications yet.</p>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { fetchCampusApps, fetchCompanies, fetchOffCampusApps, fetchStudents } from '../../lib/data';
import { Alert, Badge, Card, EmptyState, PageHeader } from '../ui';
import { statusStyle } from '../../lib/utils';
import { statusLabel } from '../../lib/types';
import { Search, Users } from 'lucide-react';
import type { CampusApplication, Company, OffCampusApplication, Student } from '../../lib/types';

export function StudentRecords() {
  const [students, setStudents] = useState<Student[]>([]);
  const [campusApps, setCampusApps] = useState<CampusApplication[]>([]);
  const [offApps, setOffApps] = useState<OffCampusApplication[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [s, ca, oa, c] = await Promise.all([
          fetchStudents(),
          fetchCampusApps(),
          fetchOffCampusApps(),
          fetchCompanies(),
        ]);
        setStudents(s);
        setCampusApps(ca);
        setOffApps(oa);
        setCompanies(c);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load records.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const companyById = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students
      .filter((s) => {
        const reg = (s.registration_no ?? '').toLowerCase();
        return !q || s.full_name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q) || reg.includes(q);
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }, [students, query]);

  const placed = (s: Student) => s.placement_status === 'placed';

  return (
    <div>
      <PageHeader title="Student Records" subtitle="Read-only registry of every registered student and their outcomes." />
      {error && <div className="mb-4"><Alert kind="error" message={error} /></div>}

      <div className="relative mb-5 min-w-56 flex-1 sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-maroon-700 focus:ring-2 focus:ring-maroon-700/20"
          placeholder="Search by name, email or registration number…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading records…</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title="No students match" hint="Adjust your search." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Course / Branch</th>
                  <th className="px-5 py-3 font-medium">CGPA</th>
                  <th className="px-5 py-3 font-medium">Campus Apps</th>
                  <th className="px-5 py-3 font-medium">Off-Campus</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const myCampus = campusApps.filter((a) => a.student_id === s.id);
                  const best = myCampus.find((a) => a.status === 'accepted');
                  const offCount = offApps.filter((a) => a.student_id === s.id).length;
                  return (
                    <tr key={s.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{s.full_name}</p>
                        <p className="text-xs text-slate-400">
                          {s.email}
                          {s.registration_no && <> · Reg. No. {s.registration_no}</>}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{s.course} · {s.branch}</td>
                      <td className="px-5 py-3 text-slate-600">{s.cgpa}</td>
                      <td className="px-5 py-3">
                        {best ? (
                          <Badge className={statusStyle(best.status)}>{companyById.get(best.company_id)?.company_name ?? 'Offer'} — Accepted</Badge>
                        ) : (
                          <span className="text-xs text-slate-400">{myCampus.length}</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{offCount}</td>
                      <td className="px-5 py-3">
                        <Badge className={placed(s) ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : 'bg-slate-100 text-slate-600 ring-slate-500/20'}>
                          {placed(s) ? 'Placed' : 'Unplaced'}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

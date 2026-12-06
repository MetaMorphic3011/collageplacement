import { useEffect, useState } from 'react';
import { fetchOffCampusApps, fetchStudents, friendlyError } from '../../lib/data';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Alert, Badge, Card, EmptyState, PageHeader } from '../ui';
import { statusStyle } from '../../lib/utils';
import { OFF_STATUSES, statusLabel } from '../../lib/types';
import type { OffCampusApplication, Student } from '../../lib/types';
import { Globe } from 'lucide-react';

export function OffCampusReview() {
  const { session } = useAuth();
  const [apps, setApps] = useState<OffCampusApplication[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadAll() {
    const [a, s] = await Promise.all([fetchOffCampusApps(), fetchStudents()]);
    setApps(a);
    setStudents(s);
  }

  useEffect(() => {
    (async () => {
      try {
        await loadAll();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load off-campus logs.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function updateStatus(app: OffCampusApplication, status: string) {
    setError('');
    try {
      await api.updateOffCampusApplication(app.id, app.student_id, status);
      setNotice('Off-campus record updated.');
      await loadAll();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  async function remove(app: OffCampusApplication) {
    setError('');
    try {
      await api.deleteOffCampusAsAdmin(app.id, session!.userId);
      setNotice('Record removed.');
      await loadAll();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  const studentById = new Map(students.map((s) => [s.id, s]));

  return (
    <div>
      <PageHeader title="Off-Campus Review" subtitle="Verify and manage off-campus applications logged by students." />
      {notice && <div className="mb-4"><Alert kind="success" message={notice} /></div>}
      {error && <div className="mb-4"><Alert kind="error" message={error} /></div>}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading records…</p>
      ) : apps.length === 0 ? (
        <EmptyState icon={<Globe className="h-6 w-6" />} title="No off-campus logs" hint="Student-logged off-campus applications will appear here." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Company</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {apps.map((a) => {
                  const student = studentById.get(a.student_id);
                  return (
                    <tr key={a.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{student?.full_name ?? 'Student'}</p>
                        <p className="text-xs text-slate-400">{student?.email}</p>
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-800">{a.company_name}</td>
                      <td className="px-5 py-3 text-slate-600">{a.job_role}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <Badge className={statusStyle(a.status)}>{statusLabel(a.status)}</Badge>
                          <select
                            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                            value={a.status}
                            onChange={(e) => { void updateStatus(a, e.target.value); }}
                          >
                            {OFF_STATUSES.map((st) => <option key={st} value={st}>{statusLabel(st)}</option>)}
                          </select>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => { void remove(a); }}
                          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                        >
                          Remove
                        </button>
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

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { fetchOffCampusApps, friendlyError } from '../../lib/data';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { statusStyle } from '../../lib/utils';
import { statusLabel } from '../../lib/types';
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, inputClass, Alert } from '../ui';
import { Globe, Plus } from 'lucide-react';
import { OFF_STATUSES } from '../../lib/types';
import type { OffCampusApplication } from '../../lib/types';

export function StudentOffCampusPage() {
  const { session } = useAuth();
  const studentId = session?.student?.id;
  const [apps, setApps] = useState<OffCampusApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const all = await fetchOffCampusApps();
    setApps(all.filter((a) => a.student_id === studentId));
  }

  useEffect(() => {
    (async () => {
      try {
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load.');
      } finally {
        setLoading(false);
      }
    })();
  }, [studentId]);

  async function addApplication(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.createOffCampusApplication({
        student_id: studentId!,
        company_name: companyName.trim(),
        job_role: jobRole.trim(),
      });
      setCompanyName('');
      setJobRole('');
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    }
    setBusy(false);
  }

  async function updateStatus(id: string, status: string) {
    try {
      await api.updateOffCampusApplication(id, studentId!, status);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  async function removeApplication(id: string) {
    try {
      await api.deleteOffCampusApplication(id, studentId!);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  return (
    <div>
      <PageHeader
        title="Off-Campus Applications"
        subtitle="Log and track job applications you submit outside campus drives."
        actions={<Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" />Log application</Button>}
      />
      {error && <div className="mb-4"><Alert kind="error" message={error} /></div>}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading…</p>
      ) : apps.length === 0 ? (
        <EmptyState icon={<Globe className="h-6 w-6" />} title="No off-campus applications yet" hint="Use “Log application” to record your first one." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3 font-medium">Company</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {apps.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">{a.company_name}</td>
                    <td className="px-5 py-3 text-slate-600">{a.job_role}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <Badge className={statusStyle(a.status)}>{statusLabel(a.status)}</Badge>
                        <select
                          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                          value={a.status}
                          onChange={(e) => { void updateStatus(a.id, e.target.value); }}
                        >
                          {OFF_STATUSES.map((s) => (
                            <option key={s} value={s}>{statusLabel(s)}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Button variant="ghost" onClick={() => { void removeApplication(a.id); }}>
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log off-campus application">
        <form onSubmit={addApplication} className="space-y-4">
          <Field label="Company Name">
            <input className={inputClass} value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="e.g. TCS" required />
          </Field>
          <Field label="Job Role">
            <input className={inputClass} value={jobRole} onChange={(e) => setJobRole(e.target.value)} placeholder="e.g. Assistant Systems Engineer" required />
          </Field>
          <div className="flex items-center gap-2">
            <Badge className="bg-sky-50 text-sky-700 ring-sky-600/20">Status starts as Applied</Badge>
          </div>
          <Button type="submit" disabled={busy} className="w-full">{busy ? 'Saving…' : 'Save application'}</Button>
        </form>
      </Modal>
    </div>
  );
}

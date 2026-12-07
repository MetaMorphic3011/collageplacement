import { useEffect, useMemo, useState } from 'react';
import { fetchCampusApps, fetchCompanies, fetchStudents, friendlyError } from '../../lib/data';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Alert, Badge, Button, Card, EmptyState, Field, Modal, PageHeader, inputClass } from '../ui';
import { TierBadge } from '../charts';
import { statusStyle } from '../../lib/utils';
import { CAMPUS_STATUSES, statusLabel } from '../../lib/types';
import type { CampusApplication, Company, Student } from '../../lib/types';
import { FileText, Mailbox, Upload } from 'lucide-react';

const OFFER_STATUSES = ['selected', 'offer_received', 'accepted'];

export function StatusAndOffers() {
  const { session } = useAuth();
  const [apps, setApps] = useState<CampusApplication[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [letterFor, setLetterFor] = useState<CampusApplication | null>(null);
  const [letterUrl, setLetterUrl] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadAll() {
    const [a, c, s] = await Promise.all([fetchCampusApps(), fetchCompanies(), fetchStudents()]);
    setApps(a);
    setCompanies(c);
    setStudents(s);
  }

  useEffect(() => {
    (async () => {
      try {
        await loadAll();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load applications.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const companyById = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);
  const studentById = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const rows = useMemo(
    () => (statusFilter === 'all' ? apps : apps.filter((a) => a.status === statusFilter)),
    [apps, statusFilter],
  );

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

  async function saveLetter() {
    if (!letterFor) return;
    setBusy(true);
    setError('');
    try {
      await api.updateCampusApplication(letterFor.id, session!.userId, {
        offer_letter_url: letterUrl.trim() || null,
      });
      setLetterFor(null);
      setLetterUrl('');
      await loadAll();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Status & Offers"
        subtitle="Move applications through the pipeline and attach offer letters."
        actions={
          <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            {CAMPUS_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </select>
        }
      />
      {error && <div className="mb-4"><Alert kind="error" message={error} /></div>}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading applications…</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={<Mailbox className="h-6 w-6" />} title="No applications" hint="Applications from students will appear here." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Company</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Offer Letter</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => {
                  const student = studentById.get(a.student_id);
                  const company = companyById.get(a.company_id);
                  const hasOffer = OFFER_STATUSES.includes(a.status);
                  return (
                    <tr key={a.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{student?.full_name ?? 'Student'}</p>
                        <p className="text-xs text-slate-400">{student?.email} · CGPA {student?.cgpa ?? '—'}</p>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-800">{company?.company_name ?? 'Company'}</span>
                          {company && <TierBadge tier={company.tier} />}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <select
                          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                          value={a.status}
                          onChange={(e) => { void updateStatus(a, e.target.value); }}
                        >
                          {CAMPUS_STATUSES.map((st) => <option key={st} value={st}>{statusLabel(st)}</option>)}
                        </select>
                      </td>
                      <td className="px-5 py-3">
                        {hasOffer ? (
                          a.offer_letter_url ? (
                            <a href={a.offer_letter_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-maroon-700 hover:underline">
                              <FileText className="h-3.5 w-3.5" /> View
                            </a>
                          ) : (
                            <Badge className="bg-amber-50 text-amber-700 ring-amber-600/25">Not uploaded</Badge>
                          )
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {hasOffer && (
                          <Button variant="ghost" onClick={() => { setLetterFor(a); setLetterUrl(a.offer_letter_url ?? ''); }}>
                            <Upload className="h-3.5 w-3.5" />{a.offer_letter_url ? 'Replace' : 'Attach'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={!!letterFor} onClose={() => setLetterFor(null)} title="Attach offer letter">
        <div className="space-y-4">
          {letterFor && (
            <div className="flex items-center gap-2">
              <Badge className={statusStyle(letterFor.status)}>{statusLabel(letterFor.status)}</Badge>
              <span className="text-sm text-slate-500">
                {studentById.get(letterFor.student_id)?.full_name} · {companyById.get(letterFor.company_id)?.company_name}
              </span>
            </div>
          )}
          <Field label="Offer Letter URL" hint="Paste a shareable link to the signed letter (PDF).">
            <input className={inputClass} value={letterUrl} onChange={(e) => setLetterUrl(e.target.value)} placeholder="https://…" />
          </Field>
          <Button onClick={() => { void saveLetter(); }} disabled={busy} className="w-full">
            {busy ? 'Saving…' : 'Save letter link'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

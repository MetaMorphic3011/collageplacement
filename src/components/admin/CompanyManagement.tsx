import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { fetchCompanies, friendlyError } from '../../lib/data';
import { useAuth } from '../../lib/auth';
import { api } from '../../lib/api';
import { Alert, Button, Card, EmptyState, Field, Modal, PageHeader, inputClass } from '../ui';
import { TierBadge } from '../charts';
import { formatDate } from '../../lib/utils';
import { TIER_LABELS, TIERS } from '../../lib/types';
import type { Company, Tier } from '../../lib/types';
import { Building2, Pencil, Plus } from 'lucide-react';

const emptyForm = {
  company_name: '',
  tier: 'mass' as Tier,
  job_role: '',
  job_description: '',
  eligibility_cgpa: '6.0',
  drive_date: '',
  is_active: true,
};

export function CompanyManagement() {
  const { session } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setCompanies(await fetchCompanies(true));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load companies.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  }

  function openEdit(company: Company) {
    setEditing(company);
    setForm({
      company_name: company.company_name,
      tier: company.tier,
      job_role: company.job_role,
      job_description: company.job_description,
      eligibility_cgpa: String(company.eligibility_cgpa),
      drive_date: company.drive_date,
      is_active: company.is_active,
    });
    setError('');
    setModalOpen(true);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    const eligibility_cgpa = Number(form.eligibility_cgpa);
    if (!form.drive_date) {
      setError('Pick a drive date.');
      return;
    }
    if (Number.isNaN(eligibility_cgpa) || eligibility_cgpa < 0 || eligibility_cgpa > 10) {
      setError('Minimum CGPA must be between 0 and 10.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        company_name: form.company_name.trim(),
        tier: form.tier,
        job_role: form.job_role.trim(),
        job_description: form.job_description.trim(),
        eligibility_cgpa,
        drive_date: form.drive_date,
        is_active: form.is_active,
      };
      if (editing) {
        await api.updateCompany(editing.id, session!.userId, payload);
      } else {
        await api.createCompany(session!.userId, payload);
      }
      setModalOpen(false);
      setNotice(editing ? `${payload.company_name} updated.` : `${payload.company_name} added to drives.`);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(company: Company) {
    setError('');
    try {
      await api.updateCompany(company.id, session!.userId, { is_active: !company.is_active });
      await load();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  return (
    <div>
      <PageHeader
        title="Company Management"
        subtitle="Add companies, publish drives and keep listings current."
        actions={<Button onClick={openCreate}><Plus className="h-4 w-4" />Add company</Button>}
      />
      {notice && <div className="mb-4"><Alert kind="success" message={notice} /></div>}
      {error && !modalOpen && <div className="mb-4"><Alert kind="error" message={error} /></div>}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading companies…</p>
      ) : companies.length === 0 ? (
        <EmptyState icon={<Building2 className="h-6 w-6" />} title="No companies yet" hint="Add your first recruiting company to open drives." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3 font-medium">Company</th>
                  <th className="px-5 py-3 font-medium">Tier</th>
                  <th className="px-5 py-3 font-medium">Min CGPA</th>
                  <th className="px-5 py-3 font-medium">Drive Date</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {companies.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{c.company_name}</p>
                      <p className="text-xs text-slate-400">{c.job_role}</p>
                    </td>
                    <td className="px-5 py-3"><TierBadge tier={c.tier} /></td>
                    <td className="px-5 py-3 text-slate-600">{c.eligibility_cgpa}</td>
                    <td className="px-5 py-3 text-slate-600">{formatDate(c.drive_date)}</td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => { void toggleActive(c); }}
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset transition-colors ${
                          c.is_active
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-500 ring-slate-500/20 hover:bg-slate-200'
                        }`}
                      >
                        {c.is_active ? 'Active' : 'Closed'}
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Button variant="ghost" onClick={() => openEdit(c)}>
                        <Pencil className="h-3.5 w-3.5" />Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.company_name}` : 'Add company'} wide>
        <form onSubmit={save} className="space-y-4">
          {error && <Alert kind="error" message={error} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company Name">
              <input className={inputClass} value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} placeholder="e.g. Infosys" required />
            </Field>
            <Field label="Tier Category">
              <select className={inputClass} value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value as Tier })}>
                {TIERS.map((t) => <option key={t} value={t}>{TIER_LABELS[t]}</option>)}
              </select>
            </Field>
            <Field label="Job Role">
              <input className={inputClass} value={form.job_role} onChange={(e) => setForm({ ...form, job_role: e.target.value })} placeholder="e.g. Systems Engineer" required />
            </Field>
            <Field label="Minimum CGPA">
              <input type="number" step="0.01" min="0" max="10" className={inputClass} value={form.eligibility_cgpa} onChange={(e) => setForm({ ...form, eligibility_cgpa: e.target.value })} required />
            </Field>
            <Field label="Drive Date">
              <input type="date" className={inputClass} value={form.drive_date} onChange={(e) => setForm({ ...form, drive_date: e.target.value })} required />
            </Field>
            <Field label="Drive Status">
              <select className={inputClass} value={form.is_active ? 'active' : 'closed'} onChange={(e) => setForm({ ...form, is_active: e.target.value === 'active' })}>
                <option value="active">Active — accepting applications</option>
                <option value="closed">Closed — not accepting</option>
              </select>
            </Field>
          </div>
          <Field label="Job Description">
            <textarea className={inputClass} rows={3} value={form.job_description} onChange={(e) => setForm({ ...form, job_description: e.target.value })} placeholder="Role overview, rounds, service agreement…" required />
          </Field>
          <Button type="submit" disabled={busy} className="w-full">{busy ? 'Saving…' : editing ? 'Save changes' : 'Add company'}</Button>
        </form>
      </Modal>
    </div>
  );
}

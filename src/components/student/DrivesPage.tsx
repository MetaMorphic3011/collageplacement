import { useEffect, useMemo, useState } from 'react';
import { fetchCampusApps, fetchCompanies, friendlyError } from '../../lib/data';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { evaluateEligibility } from '../../lib/placement';
import { Badge, Button, Card, EmptyState, PageHeader, Alert } from '../ui';
import { TierBadge } from '../charts';
import { formatDate, statusStyle, TIER_DOT } from '../../lib/utils';
import { statusLabel } from '../../lib/types';
import { Briefcase, CalendarDays, CheckCircle2, Search, XCircle } from 'lucide-react';
import type { CampusApplication, Company } from '../../lib/types';

export function DrivesPage() {
  const { session } = useAuth();
  const student = session?.student;
  const [companies, setCompanies] = useState<Company[]>([]);
  const [apps, setApps] = useState<CampusApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [onlyEligible, setOnlyEligible] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [c, a] = await Promise.all([fetchCompanies(), fetchCampusApps()]);
        setCompanies(c);
        setApps(a);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load drives.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function apply(company: Company) {
    if (!student) return;
    setNotice('');
    setError('');
    try {
      await api.createCampusApplication(student.id, company.id);
      setApps(await fetchCampusApps());
      setNotice(`Application submitted to ${company.company_name}. All the best!`);
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  const rows = useMemo(() => {
    const enriched = companies.map((company) => {
      const eligibility = student ? evaluateEligibility(student, company, apps, companies) : { eligible: false as const };
      const mine = student ? apps.find((a) => a.student_id === student.id && a.company_id === company.id) : undefined;
      return { company, eligibility, mine };
    });
    const q = query.trim().toLowerCase();
    return enriched.filter(({ company, eligibility }) => {
      if (q && !company.company_name.toLowerCase().includes(q) && !company.job_role.toLowerCase().includes(q)) return false;
      if (onlyEligible && !eligibility.eligible) return false;
      return true;
    });
  }, [companies, apps, student, query, onlyEligible]);

  return (
    <div>
      <PageHeader title="Recruitment Drives" subtitle="Browse ongoing and upcoming company visits and apply in one click." />
      {notice && <div className="mb-4"><Alert kind="success" message={notice} /></div>}
      {error && <div className="mb-4"><Alert kind="error" message={error} /></div>}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-maroon-700 focus:ring-2 focus:ring-maroon-700/20"
            placeholder="Search by company or role…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" className="h-4 w-4 accent-maroon-700" checked={onlyEligible} onChange={(e) => setOnlyEligible(e.target.checked)} />
          Eligible for me only
        </label>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading drives…</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={<Briefcase className="h-6 w-6" />} title="No drives found" hint="Try changing your search or filters." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map(({ company, eligibility, mine }) => (
            <Card key={company.id} className="flex flex-col p-5 transition-shadow hover:shadow-md">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">{company.company_name}</h3>
                  <p className="text-sm text-slate-500">{company.job_role}</p>
                </div>
                <TierBadge tier={company.tier} />
              </div>
              <p className="mb-3 line-clamp-2 text-sm leading-relaxed text-slate-600">{company.job_description}</p>
              <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{formatDate(company.drive_date)}</span>
                <span>Min CGPA: <span className="font-medium text-slate-700">{company.eligibility_cgpa}</span></span>
                {!company.is_active && <Badge className="bg-slate-100 text-slate-600 ring-slate-500/20">Closed</Badge>}
              </div>
              <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                {mine ? (
                  <Badge className={statusStyle(mine.status)}>
                    {mine.status === 'accepted' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span className={TIER_DOT[company.tier]} />}
                    {statusLabel(mine.status)}
                  </Badge>
                ) : eligibility.eligible ? (
                  <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/20"><CheckCircle2 className="h-3.5 w-3.5" />You are eligible</Badge>
                ) : (
                  <Badge className="bg-slate-100 text-slate-500 ring-slate-500/20"><XCircle className="h-3.5 w-3.5" />Not eligible</Badge>
                )}
                {mine ? (
                  <Button variant="secondary" disabled>Applied</Button>
                ) : (
                  <Button
                    onClick={() => { void apply(company); }}
                    disabled={!eligibility.eligible || !company.is_active}
                  >
                    Apply
                  </Button>
                )}
              </div>
              {!eligibility.eligible && !mine && (
                <p className="mt-2 text-xs text-rose-500">{eligibility.reason}</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

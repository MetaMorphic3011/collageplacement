import { useEffect, useState } from 'react';
import { fetchCampusApps, fetchCompanies } from '../../lib/data';
import { useAuth } from '../../lib/auth';
import { Badge, Card, EmptyState, PageHeader } from '../ui';
import { TierBadge } from '../charts';
import { formatDate, statusStyle } from '../../lib/utils';
import { statusLabel } from '../../lib/types';
import { ClipboardList, FileText, ExternalLink } from 'lucide-react';
import type { CampusApplication, CampusStatus, Company } from '../../lib/types';

const FLOW: CampusStatus[] = ['applied', 'shortlisted', 'selected', 'offer_received', 'accepted'];
const FLOW_LABELS = ['Applied', 'Shortlisted', 'Selected', 'Offer Received', 'Offer Accepted'];

export function TrackerPage() {
  const { session } = useAuth();
  const studentId = session?.student?.id;
  const [apps, setApps] = useState<CampusApplication[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [a, c] = await Promise.all([fetchCampusApps(), fetchCompanies()]);
        setApps(a.filter((x) => x.student_id === studentId));
        setCompanies(c);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load applications.');
      } finally {
        setLoading(false);
      }
    })();
  }, [studentId]);

  const companyById = new Map(companies.map((c) => [c.id, c]));
  const mine = apps.filter((a) => a.student_id === studentId);

  return (
    <div>
      <PageHeader title="Placement Tracker" subtitle="Live status of your on-campus applications." />
      {error && <p className="mb-4 text-sm text-rose-600">{error}</p>}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading…</p>
      ) : mine.length === 0 ? (
        <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No applications yet" hint="Head to Recruitment Drives and apply to your first company." />
      ) : (
        <div className="space-y-4">
          {mine.map((app) => {
            const company = companyById.get(app.company_id);
            const stageIndex = FLOW.indexOf(app.status);
            const rejected = app.status === 'rejected';
            return (
              <Card key={app.id} className="p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{company?.company_name ?? 'Company'}</h3>
                    <p className="text-sm text-slate-500">{company?.job_role}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {company && <TierBadge tier={company.tier} />}
                    <Badge className={statusStyle(app.status)}>{statusLabel(app.status)}</Badge>
                  </div>
                </div>

                {rejected ? (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    Your application was not selected this time. Keep trying — new drives are added regularly.
                  </p>
                ) : (
                  <ol className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-0">
                    {FLOW.map((stage, i) => {
                      const done = stageIndex >= i;
                      return (
                        <li key={stage} className="flex flex-1 items-start gap-3 sm:flex-col sm:items-center sm:text-center">
                          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${done ? 'bg-maroon-700 text-white' : 'bg-slate-100 text-slate-400'}`}>
                            {i + 1}
                          </span>
                          <div className="sm:-mt-1">
                            <p className={`text-xs font-medium ${done ? 'text-slate-900' : 'text-slate-400'}`}>{FLOW_LABELS[i]}</p>
                            {app.offer_letter_url && stage === 'offer_received' && done && (
                              <a href={app.offer_letter_url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-maroon-700 hover:underline">
                                <FileText className="h-3 w-3" /> View letter <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          {i < FLOW.length - 1 && <span className="hidden h-px flex-1 self-center bg-slate-200 sm:block" />}
                        </li>
                      );
                    })}
                  </ol>
                )}
                <p className="mt-3 text-xs text-slate-400">Applied on {formatDate(app.applied_at.slice(0, 10))}</p>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

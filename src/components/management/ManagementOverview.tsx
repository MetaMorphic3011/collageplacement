import { useEffect, useState } from 'react';
import { fetchCampusApps, fetchCompanies, fetchOffCampusApps, fetchStudents } from '../../lib/data';
import { Alert, Badge, Card, PageHeader, StatCard } from '../ui';
import { TierBadge } from '../charts';
import { formatDate, statusStyle } from '../../lib/utils';
import { TIERS, statusLabel } from '../../lib/types';
import type { CampusStatus } from '../../lib/types';
import type { CampusApplication, Company, OffCampusApplication, Student } from '../../lib/types';
import { Building2, Users, Briefcase, TrendingUp } from 'lucide-react';

const PIPELINE: CampusStatus[] = ['applied', 'shortlisted', 'selected', 'offer_received', 'accepted', 'rejected'];

export function ManagementOverview() {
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
        setError(err instanceof Error ? err.message : 'Failed to load overview.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const placed = students.filter((s) => s.placement_status === 'placed').length;
  const rate = students.length ? Math.round((placed / students.length) * 100) : 0;
  const offersAccepted = campusApps.filter((a) => a.status === 'accepted').length;
  const offersReceived = campusApps.filter((a) => a.status === 'offer_received').length;

  return (
    <div>
      <PageHeader title="Oversight" subtitle="Institution-wide placement health at a glance." />
      {error && <div className="mb-4"><Alert kind="error" message={error} /></div>}
      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading overview…</p>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={<TrendingUp className="h-5 w-5" />} label="Placement Rate" value={`${rate}%`} accent="bg-emerald-50 text-emerald-700" />
            <StatCard icon={<Users className="h-5 w-5" />} label="Students Placed" value={`${placed} / ${students.length}`} accent="bg-maroon-50 text-maroon-700" />
            <StatCard icon={<Briefcase className="h-5 w-5" />} label="Offers in Pipeline" value={offersReceived + offersAccepted} accent="bg-amber-50 text-amber-700" />
            <StatCard icon={<Building2 className="h-5 w-5" />} label="Recruiting Companies" value={companies.filter((c) => c.is_active).length} accent="bg-sky-50 text-sky-700" />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-4 font-semibold text-slate-900">Companies by Tier</h2>
              <div className="space-y-3">
                {TIERS.map((tier) => {
                  const inTier = companies.filter((c) => c.tier === tier);
                  const activeInTier = inTier.filter((c) => c.is_active);
                  return (
                    <div key={tier} className="flex items-center justify-between gap-3">
                      <TierBadge tier={tier} />
                      <div className="flex items-center gap-3 text-sm text-slate-500">
                        <span>{activeInTier.length} active</span>
                        <span className="font-medium text-slate-900">{inTier.length} total</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="mb-3 text-sm font-medium text-slate-700">Drive calendar</h3>
                <ul className="space-y-2">
                  {companies
                    .slice()
                    .sort((a, b) => a.drive_date.localeCompare(b.drive_date))
                    .slice(0, 5)
                    .map((c) => (
                      <li key={c.id} className="flex items-center justify-between text-sm">
                        <span className="text-slate-700">{c.company_name}</span>
                        <span className="text-slate-400">{formatDate(c.drive_date)}</span>
                      </li>
                    ))}
                </ul>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="mb-4 font-semibold text-slate-900">Application Pipeline</h2>
              <div className="space-y-3">
                {PIPELINE.map((status) => {
                  const count = campusApps.filter((a) => a.status === status).length;
                  const pct = campusApps.length ? (count / campusApps.length) * 100 : 0;
                  return (
                    <div key={status}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <Badge className={statusStyle(status)}>{statusLabel(status)}</Badge>
                        <span className="text-slate-500">{count}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-maroon-700 transition-all duration-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-500">
                {offApps.length} off-campus application{offApps.length === 1 ? '' : 's'} logged by students.
              </p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

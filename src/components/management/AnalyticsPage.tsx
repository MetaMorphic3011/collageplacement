import { useEffect, useMemo, useState } from 'react';
import { fetchCampusApps, fetchCompanies, fetchOffCampusApps, fetchStudents } from '../../lib/data';
import { Alert, Card, PageHeader } from '../ui';
import { BarChart, PieChart } from '../charts';
import { TIER_RANK } from '../../lib/placement';
import { TIER_SHORT, TIERS } from '../../lib/types';
import type { Tier } from '../../lib/types';
import type { CampusApplication, Company, OffCampusApplication, Student } from '../../lib/types';

const TIER_COLORS: Record<Tier, string> = {
  mass: 'bg-sky-500',
  core: 'bg-amber-500',
  dream: 'bg-emerald-500',
};

const OFFER_STATUSES = ['selected', 'offer_received', 'accepted'];

export function AnalyticsPage() {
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
        setError(err instanceof Error ? err.message : 'Failed to load analytics.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const tierData = useMemo(
    () =>
      TIERS.map((tier) => ({
        label: TIER_SHORT[tier],
        value: companies.filter((c) => c.tier === tier).length,
        colorClass: TIER_COLORS[tier],
      })),
    [companies],
  );

  const branchData = useMemo(() => {
    const branches = Array.from(new Set(students.map((s) => s.branch)));
    return branches.map((branch) => {
      const inBranch = students.filter((s) => s.branch === branch);
      return {
        label: branch,
        placed: inBranch.filter((s) => s.placement_status === 'placed').length,
        unplaced: inBranch.filter((s) => s.placement_status === 'unplaced').length,
      };
    });
  }, [students]);

  const offersByTier = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
    const tierById = new Map(companies.map((c) => [c.id, c.tier]));
    for (const a of campusApps) {
      if (!OFFER_STATUSES.includes(a.status)) continue;
      const tier = tierById.get(a.company_id);
      if (tier) counts[TIER_RANK[tier]] += 1;
    }
    return counts;
  }, [campusApps, companies]);

  const avgCgpaPlaced = useMemo(() => {
    const placed = students.filter((s) => s.placement_status === 'placed');
    if (!placed.length) return '—';
    return (placed.reduce((sum, s) => sum + Number(s.cgpa), 0) / placed.length).toFixed(2);
  }, [students]);

  const avgCgpaUnplaced = useMemo(() => {
    const unplaced = students.filter((s) => s.placement_status === 'unplaced');
    if (!unplaced.length) return '—';
    return (unplaced.reduce((sum, s) => sum + Number(s.cgpa), 0) / unplaced.length).toFixed(2);
  }, [students]);

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-400">Crunching numbers…</p>;
  }

  return (
    <div>
      <PageHeader title="Analytics" subtitle="Cross-cutting placement statistics for institutional review." />
      {error && <div className="mb-4"><Alert kind="error" message={error} /></div>}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 font-semibold text-slate-900">Company Mix by Tier</h2>
          <PieChart data={tierData} />
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-semibold text-slate-900">Placement Outcomes by Branch</h2>
          <BarChart data={branchData} />
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-semibold text-slate-900">Positive Outcomes by Tier</h2>
          <div className="space-y-4 py-2">
            {TIERS.map((tier) => {
              const rank = TIER_RANK[tier];
              const total = companies.filter((c) => c.tier === tier).length;
              const max = Math.max(1, ...Object.values(offersByTier));
              return (
                <div key={tier}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-slate-600">{TIER_SHORT[tier]}</span>
                    <span className="font-medium text-slate-900">{offersByTier[rank]} outcome{offersByTier[rank] === 1 ? '' : 's'}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full transition-all duration-500 ${TIER_COLORS[tier]}`} style={{ width: `${(offersByTier[rank] / max) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{total} recruiting compan{total === 1 ? 'y' : 'ies'} in tier</p>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-semibold text-slate-900">Cohort Indicators</h2>
          <dl className="divide-y divide-slate-100">
            {[
              ['Average CGPA — placed students', avgCgpaPlaced],
              ['Average CGPA — unplaced students', avgCgpaUnplaced],
              ['Off-campus applications logged', String(offApps.length)],
              ['Total campus applications', String(campusApps.length)],
              ['Applications per student', students.length ? (campusApps.length / students.length).toFixed(1) : '0'],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between py-3 text-sm">
                <dt className="text-slate-600">{label}</dt>
                <dd className="font-semibold text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}

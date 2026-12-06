import { Card, PageHeader } from '../ui';
import { TierBadge } from '../charts';
import { ShieldCheck, Layers, Ban, FileCheck } from 'lucide-react';

export function PolicyPage() {
  return (
    <div>
      <PageHeader title="Placement Policy" subtitle="Institutional guidelines governing campus recruitment." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-3 flex items-center gap-2">
            <Layers className="h-5 w-5 text-maroon-700" />
            <h2 className="font-semibold text-slate-900">Company Tiers & Upward-Only Mobility</h2>
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            <TierBadge tier="mass" />
            <TierBadge tier="core" />
            <TierBadge tier="dream" />
          </div>
          <ul className="list-inside list-disc space-y-2 text-sm leading-relaxed text-slate-600">
            <li><strong>Mass Recruiters (Tier 1)</strong> hire in volume across branches with relaxed criteria.</li>
            <li><strong>Core Companies (Tier 2)</strong> are domain-specific engineering and specialist firms.</li>
            <li><strong>Dream Companies (Tier 3)</strong> are premium global product companies.</li>
            <li>Students holding a Core or Dream offer/selection <strong>cannot apply to lower-tier companies</strong>. Higher tiers always remain open.</li>
          </ul>
        </Card>

        <Card className="p-6">
          <div className="mb-3 flex items-center gap-2">
            <Ban className="h-5 w-5 text-rose-500" />
            <h2 className="font-semibold text-slate-900">Two-Offer Ceiling</h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            A student may hold at most <strong>two accepted on-campus offers</strong>. Once two offers are
            accepted, the portal automatically blocks further campus drive applications so every
            registered student gets a fair opportunity.
          </p>
        </Card>

        <Card className="p-6">
          <div className="mb-3 flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-sky-600" />
            <h2 className="font-semibold text-slate-900">Eligibility & Applications</h2>
          </div>
          <ul className="list-inside list-disc space-y-2 text-sm leading-relaxed text-slate-600">
            <li>Each company drive lists a minimum CGPA cut-off; applications below it are not permitted.</li>
            <li>One application per company per student; duplicates are rejected automatically.</li>
            <li>Application status moves through Applied → Shortlisted → Selected → Offer Received → Offer Accepted.</li>
            <li>Offer letters uploaded by the placement department appear directly in your tracker.</li>
          </ul>
        </Card>

        <Card className="p-6">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="font-semibold text-slate-900">Code of Conduct</h2>
          </div>
          <ul className="list-inside list-disc space-y-2 text-sm leading-relaxed text-slate-600">
            <li>Profiles must reflect accurate academic records; CGPA is verified against registrar data.</li>
            <li>Students must honour drive dates and interview slots allocated by the placement department.</li>
            <li>Declining a shortlist after confirmation requires prior approval from the placement office.</li>
            <li>Off-campus applications may be logged independently and do not affect campus eligibility.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

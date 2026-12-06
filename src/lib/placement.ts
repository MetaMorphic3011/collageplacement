import type { CampusApplication, Company, Student } from './types';

export const TIER_RANK: Record<string, number> = { mass: 1, core: 2, dream: 3 };

export interface Eligibility {
  eligible: boolean;
  reason?: string;
}

const OFFER_STATUSES = ['selected', 'offer_received', 'accepted'];

export function evaluateEligibility(
  student: Student,
  company: Company,
  apps: CampusApplication[],
  companies: Company[],
): Eligibility {
  if (apps.some((a) => a.student_id === student.id && a.company_id === company.id)) {
    return { eligible: false, reason: 'You have already applied to this drive.' };
  }

  const accepted = apps.filter((a) => a.student_id === student.id && a.status === 'accepted').length;
  if (accepted >= 2) {
    return {
      eligible: false,
      reason: 'You have accepted 2 on-campus offers — campus applications are closed for you.',
    };
  }

  const tierById = new Map(companies.map((c) => [c.id, c.tier]));
  let highestHeld = 0;
  for (const a of apps) {
    if (a.student_id === student.id && OFFER_STATUSES.includes(a.status)) {
      const tier = tierById.get(a.company_id);
      if (tier) highestHeld = Math.max(highestHeld, TIER_RANK[tier]);
    }
  }
  const target = TIER_RANK[company.tier];
  if (highestHeld > target) {
    return {
      eligible: false,
      reason: 'You hold a higher-tier offer, so this lower-tier drive is not open to you.',
    };
  }

  if (student.cgpa < company.eligibility_cgpa) {
    return { eligible: false, reason: `Eligibility: minimum CGPA ${company.eligibility_cgpa} required.` };
  }

  return { eligible: true };
}

export function isPlacedStatus(status: string): boolean {
  return OFFER_STATUSES.includes(status);
}

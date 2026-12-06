import type { CampusStatus, OffCampusStatus, Tier } from './types';
import { statusLabel } from './types';

export async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const buffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const TIER_STYLES: Record<Tier, string> = {
  mass: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  core: 'bg-gold-100 text-gold-800 ring-gold-600/25',
  dream: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
};

export const TIER_DOT: Record<Tier, string> = {
  mass: 'bg-sky-500',
  core: 'bg-gold-500',
  dream: 'bg-emerald-500',
};

const STATUS_STYLES: Record<string, string> = {
  applied: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  saved: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  shortlisted: 'bg-gold-100 text-gold-800 ring-gold-600/25',
  interview: 'bg-gold-100 text-gold-800 ring-gold-600/25',
  selected: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  offer_received: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  offer: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  accepted: 'bg-emerald-600 text-white ring-emerald-600',
  rejected: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

export function statusStyle(status: CampusStatus | OffCampusStatus): string {
  return STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 ring-slate-500/20';
}

export { statusLabel };

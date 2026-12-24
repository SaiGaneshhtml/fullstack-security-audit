import { AuditLog } from '../services/audit.service';
import { BarRow, Slice } from '../ui/charts/scale';

/** What the server writes down, in words anyone can read. */
export const KINDS: Record<string, { label: string; color: string; says: (who: string) => string }> = {
  LOGIN_SUCCESS: { label: 'Signed in', color: 'var(--s1)', says: who => `${who} signed in` },
  LOGIN_FAILED: { label: 'Wrong password', color: 'var(--no)', says: who => `Wrong password for ${who}` },
  LOGOUT: { label: 'Signed out', color: 'var(--s3)', says: who => `${who} signed out` },
  REGISTER_SUCCESS: { label: 'New account', color: 'var(--s2)', says: who => `${who} opened an account` },
  REGISTER_FAILED: { label: 'Sign-up refused', color: 'var(--s5)', says: who => `Sign-up refused for ${who}` },
  USER_CREATE: { label: 'User added', color: 'var(--s4)', says: who => `${who} added a user` },
  USER_UPDATE: { label: 'User changed', color: 'var(--s4)', says: who => `${who} changed a user` },
  USER_DELETE: { label: 'User removed', color: 'var(--s4)', says: who => `${who} removed a user` }
};

const HOUR = 3_600_000;
export const who = (log: AuditLog): string => log.user?.name ?? log.details?.email ?? 'someone';
export const sentence = (log: AuditLog): string => KINDS[log.action]?.says(who(log)) ?? log.action.toLowerCase().replace(/_/g, ' ');
export const place = (log: AuditLog): string => (log.ipAddress ?? 'unknown').replace('::ffff:', '').replace(/^::1$/, 'this computer');

/** A short name for the browser or tool behind a user agent text. */
export function device(agent = ''): string {
  if (/curl|python|bot|wget|java|go-http|postman|node/i.test(agent)) return 'Script or bot';
  const os = /android/i.test(agent) ? 'Android' : /iphone|ipad/i.test(agent) ? 'iPhone' : /windows/i.test(agent) ? 'Windows' : /mac os/i.test(agent) ? 'Mac' : /linux/i.test(agent) ? 'Linux' : '';
  return os || 'Unknown';
}

export const since = (logs: AuditLog[], now: number, hours: number): AuditLog[] => logs.filter(l => Date.parse(l.createdAt) > now - hours * HOUR);

/** Allowed and stopped events for each of the last 24 hours, oldest first. */
export function byHour(logs: AuditLog[], now: number, hours = 24): BarRow[] {
  const end = Math.ceil(now / HOUR) * HOUR;
  const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric' });
  return Array.from({ length: hours }, (_, i) => {
    const from = end - (hours - i) * HOUR;
    const mine = logs.filter(l => { const t = Date.parse(l.createdAt); return t >= from && t < from + HOUR; });
    const stopped = mine.filter(l => l.status === 'FAILED').length;
    return { label: clock(from), title: `${clock(from)} to ${clock(from + HOUR)}`, values: [mine.length - stopped, stopped] };
  });
}

/** Counts by a name, biggest first. Everything after `max` becomes "Other". */
export function countBy(logs: AuditLog[], name: (log: AuditLog) => string, colors: string[], max = 5): Slice[] {
  const counts = new Map<string, number>();
  for (const log of logs) counts.set(name(log), (counts.get(name(log)) ?? 0) + 1);
  const sorted = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const rest = sorted.slice(max).reduce((sum, [, n]) => sum + n, 0);
  return [...sorted.slice(0, max), ...(rest ? [['Other', rest] as [string, number]] : [])].map(([label, value], i) => ({ name: label, value, color: colors[i % colors.length] }));
}

export function byKind(logs: AuditLog[]): Slice[] {
  const names = new Map(Object.values(KINDS).map(k => [k.label, k.color]));
  return countBy(logs, l => KINDS[l.action]?.label ?? 'Other', ['var(--s4)'], 6).map(s => ({ ...s, color: names.get(s.name) ?? s.color }));
}

export interface Suspect { ip: string; tries: number; targets: number; from: string; to: string }

/** Someone guessing passwords: at least `tries` wrong passwords from one address within `minutes`. */
export function suspects(logs: AuditLog[], tries = 5, minutes = 10): Suspect[] {
  const groups = new Map<string, AuditLog[]>();
  for (const log of logs) if (log.action === 'LOGIN_FAILED') groups.set(place(log), [...(groups.get(place(log)) ?? []), log]);
  const found: Suspect[] = [];
  for (const [ip, list] of groups) {
    const times = list.map(l => Date.parse(l.createdAt)).sort((a, b) => a - b);
    const burst = times.some((t, i) => i + tries - 1 < times.length && times[i + tries - 1] - t <= minutes * 60_000);
    if (burst) found.push({ ip, tries: list.length, targets: new Set(list.map(who)).size, from: new Date(times[0]).toISOString(), to: new Date(times[times.length - 1]).toISOString() });
  }
  return found.sort((a, b) => b.tries - a.tries);
}

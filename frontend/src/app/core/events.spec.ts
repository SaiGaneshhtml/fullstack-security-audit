import { AuditLog } from '../services/audit.service';
import { DemoLog } from './demo';
import { byHour, byKind, countBy, device, place, sentence, since, suspects } from './events';

const NOW = Date.parse('2026-01-02T10:30:00.000Z');
let id = 0;
const log = (minutesAgo: number, over: Partial<AuditLog> = {}): AuditLog => {
  const at = new Date(NOW - minutesAgo * 60_000).toISOString();
  return { id: `l${id++}`, action: 'LOGIN_FAILED', status: 'FAILED', ipAddress: '203.0.113.9', details: { email: 'a@example.com' }, createdAt: at, updatedAt: at, ...over };
};

describe('events in words', () => {
  it('names the person, or the email when nobody signed in', () => {
    expect(sentence(log(1, { action: 'LOGIN_SUCCESS', user: { id: '1', name: 'Priya', email: 'p@x.y' } }))).toBe('Priya signed in');
    expect(sentence(log(1))).toBe('Wrong password for a@example.com');
    expect(sentence(log(1, { details: null }))).toBe('Wrong password for someone');
    expect(sentence(log(1, { action: 'NEW_THING' }))).toBe('new thing');
  });
  it('tidies addresses', () => {
    expect(place(log(1, { ipAddress: '::ffff:10.0.0.4' }))).toBe('10.0.0.4');
    expect(place(log(1, { ipAddress: '::1' }))).toBe('this computer');
    expect(place(log(1, { ipAddress: undefined }))).toBe('unknown');
  });
  it('recognises devices and tools', () => {
    expect(device('Mozilla/5.0 (Windows NT 10.0) Chrome')).toBe('Windows');
    expect(device('Mozilla/5.0 (Linux; Android 14)')).toBe('Android');
    expect(device('Mozilla/5.0 (iPhone; CPU iPhone OS 17 like Mac OS X)')).toBe('iPhone');
    expect(device('python-requests/2.31')).toBe('Script or bot');
    expect(device(undefined)).toBe('Unknown');
  });
});

describe('numbers for the charts', () => {
  it('puts every event of the last day in exactly one hour', () => {
    const logs = since([log(1), log(70, { status: 'SUCCESS' }), log(23 * 60), log(25 * 60)], NOW, 24);
    const rows = byHour(logs, NOW);
    expect(rows.length).toBe(24);
    expect(rows.flatMap(r => r.values).reduce((a, b) => a + b, 0)).toBe(3);
    expect(rows.at(-1)!.values).toEqual([0, 1]);
  });
  it('counts the biggest first and folds the rest into Other', () => {
    const logs = ['a', 'a', 'a', 'b', 'b', 'c', 'd'].map(ip => log(1, { ipAddress: ip }));
    expect(countBy(logs, place, ['red'], 2).map(s => [s.name, s.value])).toEqual([['a', 3], ['b', 2], ['Other', 2]]);
  });
  it('keeps one colour per type of event', () => {
    expect(byKind([log(1)])[0]).toEqual({ name: 'Wrong password', value: 1, color: 'var(--no)' });
  });
});

describe('spotting a password guesser', () => {
  it('needs five wrong tries from one address within ten minutes', () => {
    expect(suspects([1, 2, 3, 4].map(m => log(m)))).toEqual([]);
    expect(suspects([1, 2, 3, 4, 5].map(m => log(m)))[0]).toEqual(jasmine.objectContaining({ ip: '203.0.113.9', tries: 5, targets: 1 }));
  });
  it('ignores slow mistakes, and mistakes from many places', () => {
    expect(suspects([1, 60, 120, 180, 240].map(m => log(m)))).toEqual([]);
    expect(suspects([1, 2, 3, 4, 5].map(m => log(m, { ipAddress: `10.0.0.${m}` })))).toEqual([]);
  });
  it('ignores people who got in', () => {
    expect(suspects([1, 2, 3, 4, 5].map(m => log(m, { action: 'LOGIN_SUCCESS', status: 'SUCCESS' })))).toEqual([]);
  });
});

describe('DemoLog', () => {
  const demo = () => new DemoLog(() => NOW);
  it('has a full day with a password guesser in it', () => {
    const all = demo().query({ limit: 1000 }).results;
    expect(all.length).toBeGreaterThan(80);
    expect(suspects(all).length).toBeGreaterThan(0);
  });
  it('filters, sorts and pages like the real API', () => {
    const d = demo();
    const failed = d.query({ status: 'FAILED', limit: 5, page: 2 });
    expect(failed.results.length).toBe(5);
    expect(failed.results.every(l => l.status === 'FAILED')).toBeTrue();
    expect(failed.totalPages).toBe(Math.ceil(failed.totalResults / 5));
    const oldest = d.query({ sortBy: 'createdAt:asc', limit: 2 }).results;
    expect(oldest[0].createdAt <= oldest[1].createdAt).toBeTrue();
    expect(d.query({ action: 'NOPE' }).totalResults).toBe(0);
  });
  it('adds one event per tick', () => {
    const d = demo(), before = d.query({}).totalResults;
    d.tick();
    expect(d.query({}).totalResults).toBe(before + 1);
  });
  it('only uses addresses reserved for examples', () => {
    expect(demo().query({ limit: 1000 }).results.every(l => /^(198\.51\.100|203\.0\.113)\./.test(l.ipAddress!) && /@example\.com$/.test(l.user?.email ?? l.details?.email ?? ''))).toBeTrue();
  });
});

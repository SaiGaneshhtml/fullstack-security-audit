import { AuditLog, LogQuery, PaginatedResult } from '../services/audit.service';

/** Sample visitors. The addresses are from ranges reserved for examples, so they belong to nobody. */
const PEOPLE = ['Priya Nair', 'Daniel Okoro', 'Mei Lin', 'Sofia Rossi', 'Arjun Mehta', 'Hana Suzuki', 'Lucas Silva', 'Emma Clark'].map((name, i) => ({ id: `u${i}`, name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, ip: `198.51.100.${20 + i * 7}` }));
const AGENTS = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari', 'Mozilla/5.0 (Linux; Android 14) Chrome', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari'];
const GUESSER = { ip: '203.0.113.66', agent: 'python-requests/2.31' };
const HOUR = 3_600_000;

/** Makes a day of believable events in the browser, then adds a new one every few seconds. Nothing leaves the page. */
export class DemoLog {
  private logs: AuditLog[] = [];
  private nextId = 1;

  constructor(private now: () => number = Date.now, private random: () => number = Math.random) {
    const end = now();
    for (let h = 24; h > 0; h--) {
      const hour = new Date(end - h * HOUR).getHours();
      const busy = hour >= 9 && hour < 19 ? 11 : hour >= 7 && hour < 23 ? 5 : 1;
      for (let i = 0; i < busy; i++) this.visit(end - h * HOUR + this.random() * HOUR);
    }
    // One password guesser in the night, and one who is at it right now.
    for (const [start, tries] of [[end - 9 * HOUR, 14], [end - 8 * 60_000, 8]]) for (let i = 0; i < tries; i++) this.guess(start + i * 22_000);
    // Ordinary people keep coming in between.
    for (let i = 0; i < 9; i++) this.visit(end - 8 * 60_000 * this.random());
    this.logs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  private add(at: number, action: string, ok: boolean, ip: string, userAgent: string, extra: Partial<AuditLog>): AuditLog {
    const time = new Date(at).toISOString();
    const log: AuditLog = { id: `demo-${this.nextId++}`, action, status: ok ? 'SUCCESS' : 'FAILED', ipAddress: ip, userAgent, createdAt: time, updatedAt: time, ...extra };
    this.logs.unshift(log);
    return log;
  }

  private guess(at: number): AuditLog {
    const target = PEOPLE[Math.floor(this.random() * 3)];
    return this.add(at, 'LOGIN_FAILED', false, GUESSER.ip, GUESSER.agent, { details: { email: target.email, error: 'Incorrect email or password' } });
  }

  private visit(at: number): AuditLog {
    const index = Math.floor(this.random() * PEOPLE.length);
    const { ip, ...user } = PEOPLE[index];
    const agent = AGENTS[index % AGENTS.length], dice = this.random();
    const details = { email: user.email };
    if (dice < 0.56) return this.add(at, 'LOGIN_SUCCESS', true, ip, agent, { user, details });
    if (dice < 0.72) return this.add(at, 'LOGOUT', true, ip, agent, { user });
    if (dice < 0.86) return this.add(at, 'LOGIN_FAILED', false, ip, agent, { details: { ...details, error: 'Incorrect email or password' } });
    if (dice < 0.93) return this.add(at, 'REGISTER_SUCCESS', true, ip, agent, { user, details });
    if (dice < 0.96) return this.add(at, 'REGISTER_FAILED', false, ip, agent, { details: { ...details, error: 'Email already taken' } });
    return this.add(at, 'USER_UPDATE', true, ip, agent, { user, details });
  }

  tick(): AuditLog { return this.random() < 0.25 ? this.guess(this.now()) : this.visit(this.now()); }

  /** Answers the same questions as the real API, in the same shape. */
  query({ action, status, sortBy = 'createdAt:desc', limit = 10, page = 1 }: LogQuery): PaginatedResult<AuditLog> {
    const [key, order] = sortBy.split(':') as ['createdAt' | 'action', string];
    const all = this.logs.filter(l => (!action || l.action === action) && (!status || l.status === status))
      .sort((a, b) => a[key].localeCompare(b[key]) * (order === 'desc' ? -1 : 1));
    return { results: all.slice((page - 1) * limit, page * limit), page, limit, totalPages: Math.max(1, Math.ceil(all.length / limit)), totalResults: all.length };
  }
}

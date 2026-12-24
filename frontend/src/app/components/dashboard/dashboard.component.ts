import { DatePipe, JsonPipe } from '@angular/common';
import { Component, DestroyRef, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { EMPTY, catchError, exhaustMap, timer } from 'rxjs';
import { KINDS, byHour, byKind, countBy, device, place, sentence, since, suspects } from '../../core/events';
import { AuditLog, AuditService, PaginatedResult } from '../../services/audit.service';
import { AuthService } from '../../services/auth.service';
import { Bars } from '../../ui/charts/bars';
import { ChartCard } from '../../ui/charts/chart-card';
import { Donut } from '../../ui/charts/donut';
import { Ranks } from '../../ui/charts/ranks';
import { Gate } from '../../ui/gate';

/** How many of the newest events the charts are drawn from. */
export const SAMPLE = 500;
const DEMO_MS = 4000;
const LIVE_MS = 10_000;
const PALETTE = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)'];

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DatePipe, JsonPipe, Bars, ChartCard, Donut, Gate, Ranks],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly audit = inject(AuditService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('details');

  protected readonly user = this.auth.currentUserValue;
  readonly recent = signal<AuditLog[]>([]);
  readonly table = signal<PaginatedResult<AuditLog> | null>(null);
  readonly action = signal('');
  readonly status = signal<'' | 'SUCCESS' | 'FAILED'>('');
  readonly sortBy = signal('createdAt:desc');
  readonly page = signal(1);
  readonly problem = signal<'' | 'offline' | 'forbidden'>('');
  readonly open = signal<AuditLog | null>(null);
  private readonly now = signal(Date.now());

  protected readonly kinds = Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label }));
  protected readonly gates = [{ name: 'Allowed', color: 'var(--s1)' }, { name: 'Stopped', color: 'var(--no)' }];
  protected readonly sentence = sentence;
  protected readonly place = place;
  protected readonly device = device;

  protected readonly today = computed(() => since(this.recent(), this.now(), 24));
  protected readonly stopped = computed(() => this.today().filter(l => l.status === 'FAILED'));
  protected readonly suspects = computed(() => suspects(this.today()));
  /** The charts cover less than a day when there are more events than the sample holds. */
  protected readonly capped = computed(() => this.recent().length >= SAMPLE && this.today().length === this.recent().length);

  protected readonly hours = computed(() => byHour(this.today(), this.now()));
  protected readonly what = computed(() => byKind(this.today()));
  protected readonly where = computed(() => countBy(this.stopped(), place, ['var(--no)']));
  protected readonly tools = computed(() => countBy(this.today(), l => device(l.userAgent), PALETTE, 5));
  protected readonly tables = computed(() => ({
    hours: { head: ['Hour from', 'Allowed', 'Stopped'], rows: this.hours().map(h => [h.label, ...h.values]) },
    what: { head: ['Event', 'Count'], rows: this.what().map(s => [s.name, s.value]) },
    where: { head: ['Address', 'Stopped'], rows: this.where().map(s => [s.name, s.value]) },
    tools: { head: ['Device', 'Events'], rows: this.tools().map(s => [s.name, s.value]) }
  }));

  ngOnInit(): void {
    timer(0, this.auth.isDemo ? DEMO_MS : LIVE_MS)
      .pipe(
        exhaustMap(tick => {
          if (tick) this.audit.advance();
          return this.audit.getLogs({ limit: SAMPLE, sortBy: 'createdAt:desc' }).pipe(catchError(e => this.failed(e)));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(result => {
        this.problem.set('');
        this.now.set(Date.now());
        this.recent.set(result.results);
        this.load();
      });
  }

  private failed(error: { status?: number }) {
    if (error.status === 401) this.logout();
    // A normal account may sign in, but only an admin may read the log.
    else this.problem.set(error.status === 403 ? 'forbidden' : 'offline');
    return EMPTY;
  }

  load(): void {
    this.audit.getLogs({ page: this.page(), limit: 10, sortBy: this.sortBy(), action: this.action() || undefined, status: this.status() || undefined })
      .pipe(catchError(e => this.failed(e)), takeUntilDestroyed(this.destroyRef))
      .subscribe(result => this.table.set(result));
  }

  filter(change: { action?: string; status?: '' | 'SUCCESS' | 'FAILED'; sortBy?: string }): void {
    if (change.action !== undefined) this.action.set(change.action);
    if (change.status !== undefined) this.status.set(change.status);
    if (change.sortBy !== undefined) this.sortBy.set(change.sortBy);
    this.page.set(1);
    this.load();
  }

  turn(page: number): void {
    if (page < 1 || page > (this.table()?.totalPages ?? 1)) return;
    this.page.set(page);
    this.load();
  }

  show(log: AuditLog): void { this.open.set(log); this.dialog()?.nativeElement.showModal(); }
  close(): void { this.dialog()?.nativeElement.close(); }

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}

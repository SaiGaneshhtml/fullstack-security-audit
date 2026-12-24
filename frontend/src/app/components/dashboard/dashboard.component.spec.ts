import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { ClockService } from '../../core/clock.service';
import { AuditLog } from '../../services/audit.service';
import { AuditService, LogQuery } from '../../services/audit.service';
import { AuthService } from '../../services/auth.service';
import { DashboardComponent, SAMPLE } from './dashboard.component';

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const log = (id: string, minutes: number, over: Partial<AuditLog> = {}): AuditLog => ({ id, action: 'LOGIN_SUCCESS', status: 'SUCCESS', user: { id: '1', name: 'Priya Nair', email: 'p@example.com' }, ipAddress: '10.0.0.1', userAgent: 'Windows', createdAt: ago(minutes), updatedAt: ago(minutes), ...over });
const failed = (id: string, minutes: number) => log(id, minutes, { action: 'LOGIN_FAILED', status: 'FAILED', user: undefined, ipAddress: '203.0.113.9', details: { email: 'p@example.com', error: 'Incorrect email or password' } });

describe('DashboardComponent', () => {
  let f: ComponentFixture<DashboardComponent>;
  let el: HTMLElement;
  let audit: { getLogs: jasmine.Spy; advance: jasmine.Spy };
  let auth: { currentUserValue: unknown; isDemo: boolean; logout: jasmine.Spy };
  let go: jasmine.Spy;
  const lastQuery = (): LogQuery => audit.getLogs.calls.mostRecent().args[0];

  function setup(logs: AuditLog[], totalPages = 3) {
    audit = { advance: jasmine.createSpy('advance'), getLogs: jasmine.createSpy('getLogs').and.callFake((q: LogQuery) => of({ results: logs.slice(0, q.limit), page: q.page ?? 1, limit: q.limit, totalPages, totalResults: logs.length })) };
    auth = { currentUserValue: { name: 'Admin', role: 'admin' }, isDemo: false, logout: jasmine.createSpy('logout') };
    TestBed.configureTestingModule({ imports: [DashboardComponent], providers: [provideRouter([]), { provide: AuditService, useValue: audit }, { provide: AuthService, useValue: auth }, { provide: ClockService, useValue: { night: signal(false) } }] });
    go = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    f = TestBed.createComponent(DashboardComponent);
    el = f.nativeElement;
  }
  /** Starts the page, lets the first answer arrive, and stops all timers at the end. */
  const run = (check: () => void) => fakeAsync(() => { f.detectChanges(); tick(0); f.detectChanges(); check(); f.destroy(); });

  it('counts who was allowed and who was stopped', () => {
    setup([log('a', 5), log('b', 9), failed('c', 12)]);
    run(() => {
      expect(el.querySelector('h1')?.textContent).toContain('3 knocks');
      expect([...el.querySelectorAll('.summary dd')].map(d => d.textContent)).toEqual(['2', '1']);
      expect(el.querySelector('.calm')).not.toBeNull();
    })();
  });

  it('leaves out events older than a day', () => {
    setup([log('a', 5), log('b', 60 * 30)]);
    run(() => expect(el.querySelector('h1')?.textContent).toContain('1 knock on'))();
  });

  it('warns about someone guessing passwords', () => {
    setup([1, 2, 3, 4, 5, 6].map(m => failed(`f${m}`, m)));
    run(() => expect(el.querySelector('.alert')?.textContent).toContain('6 wrong tries from 203.0.113.9 on 1 account'))();
  });

  it('writes each entry as a sentence with its result', () => {
    setup([log('a', 5), failed('c', 12)]);
    run(() => {
      const rows = [...el.querySelectorAll('.book li')].map(r => r.textContent);
      expect(rows[0]).toContain('Priya Nair signed in');
      expect(rows[0]).toContain('Allowed');
      expect(rows[1]).toContain('Wrong password for p@example.com');
      expect(rows[1]).toContain('Stopped');
    })();
  });

  it('draws four charts', () => {
    setup([log('a', 5), failed('c', 12)]);
    run(() => expect(el.querySelectorAll('app-chart-card').length).toBe(4))();
  });

  it('asks the server for a filter, and goes back to page one', () => {
    setup([log('a', 5)]);
    run(() => {
      f.componentInstance.turn(2);
      expect(lastQuery().page).toBe(2);
      f.componentInstance.filter({ status: 'FAILED' });
      expect(lastQuery()).toEqual(jasmine.objectContaining({ status: 'FAILED', page: 1 }));
      f.componentInstance.filter({ action: 'LOGOUT', sortBy: 'createdAt:asc' });
      expect(lastQuery()).toEqual(jasmine.objectContaining({ status: 'FAILED', action: 'LOGOUT', sortBy: 'createdAt:asc' }));
      f.componentInstance.filter({ status: '' });
      expect(lastQuery().status).toBeUndefined();
    })();
  });

  it('stays inside the first and last page', () => {
    setup([log('a', 5)], 2);
    run(() => {
      const calls = audit.getLogs.calls.count();
      f.componentInstance.turn(0);
      f.componentInstance.turn(3);
      expect(audit.getLogs.calls.count()).toBe(calls);
    })();
  });

  it('opens an entry with its details, and closes it', () => {
    setup([failed('c', 12)]);
    run(() => {
      el.querySelector<HTMLButtonElement>('.book button')!.click();
      f.detectChanges();
      const dialog = el.querySelector('dialog')!;
      expect(dialog.open).toBeTrue();
      expect(dialog.textContent).toContain('Incorrect email or password');
      f.componentInstance.close();
      expect(dialog.open).toBeFalse();
    })();
  });

  it('refreshes by itself every 10 seconds', fakeAsync(() => {
    setup([log('a', 5)]);
    f.detectChanges(); tick(0);
    const big = () => audit.getLogs.calls.allArgs().filter(([q]) => q.limit === SAMPLE).length;
    expect(big()).toBe(1);
    tick(10_000);
    expect(big()).toBe(2);
    f.destroy();
  }));

  it('signs out when the session has ended', () => {
    setup([]);
    audit.getLogs.and.returnValue(throwError(() => ({ status: 401 })));
    run(() => { expect(auth.logout).toHaveBeenCalled(); expect(go).toHaveBeenCalledWith(['/login']); })();
  });

  it('tells a normal account why the log is closed, without throwing it out', () => {
    setup([]);
    audit.getLogs.and.returnValue(throwError(() => ({ status: 403 })));
    run(() => { expect(auth.logout).not.toHaveBeenCalled(); expect(el.textContent).toContain('needs an admin account'); })();
  });

  it('keeps the last numbers when the server stops answering, and recovers', fakeAsync(() => {
    setup([log('a', 5)]);
    f.detectChanges(); tick(0); f.detectChanges();
    const works = audit.getLogs.and;
    const good = of({ results: [log('a', 5)], page: 1, limit: 10, totalPages: 1, totalResults: 1 });
    works.returnValue(throwError(() => ({ status: 0 })));
    tick(10_000); f.detectChanges();
    expect(el.querySelector('.notice')?.textContent).toContain("Can't reach the server");
    expect(el.querySelector('h1')?.textContent).toContain('1 knock');
    works.returnValue(good);
    tick(10_000); f.detectChanges();
    expect(el.querySelector('.notice')).toBeNull();
    f.destroy();
  }));

  it('says so when it shows sample data', () => {
    setup([log('a', 5)]);
    auth.isDemo = true;
    run(() => { expect(el.querySelector('.live')?.textContent).toContain('Sample data'); expect(el.textContent).toContain('Leave demo'); })();
  });
});

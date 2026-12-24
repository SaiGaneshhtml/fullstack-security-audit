import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ClockService } from '../core/clock.service';
import { AuditLog } from '../services/audit.service';
import { Bars } from './charts/bars';
import { Donut } from './charts/donut';
import { Ranks } from './charts/ranks';
import { niceTicks } from './charts/scale';
import { Gate } from './gate';

const at = new Date().toISOString();
const log = (id: string, ok: boolean, name = 'Priya Nair'): AuditLog => ({ id, action: ok ? 'LOGIN_SUCCESS' : 'LOGIN_FAILED', status: ok ? 'SUCCESS' : 'FAILED', ipAddress: '203.0.113.9', user: ok ? { id: '1', name, email: 'p@x.y' } : undefined, details: ok ? null : { email: 'p@x.y', error: 'Incorrect email or password' }, createdAt: at, updatedAt: at });

describe('Gate', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [{ provide: ClockService, useValue: { night: signal(false) } }] }));
  const show = (events: AuditLog[]) => { const f = TestBed.createComponent(Gate); f.componentRef.setInput('events', events); f.detectChanges(); return f; };

  it('opens for someone who is allowed', fakeAsync(() => {
    const f = show([log('a', true)]);
    tick(300); f.detectChanges();
    expect(f.nativeElement.querySelector('.person.ok')).not.toBeNull();
    tick(1750); f.detectChanges();
    expect(f.nativeElement.querySelector('.sign').textContent).toContain('Welcome, Priya');
    expect(f.nativeElement.querySelector('.arm').classList).toContain('up');
    f.destroy();
  }));

  it('stays shut for a wrong password, and says it out loud', fakeAsync(() => {
    const f = show([log('a', false)]);
    tick(300 + 1750); f.detectChanges();
    expect(f.nativeElement.querySelector('.person.no')).not.toBeNull();
    expect(f.nativeElement.querySelector('.arm').classList).not.toContain('up');
    expect(f.nativeElement.querySelector('[role=status]').textContent).toContain('Turned away. Incorrect email or password, from 203.0.113.9');
    f.destroy();
  }));

  it('names a password guesser after five tries', fakeAsync(() => {
    const f = show([1, 2, 3, 4, 5].map(i => log(`x${i}`, false)));
    tick(300 + 1750); f.detectChanges();
    expect(f.nativeElement.querySelector('.sign').textContent).toContain('Guessing passwords');
    f.destroy();
  }));

  it('waits quietly when there are no events', fakeAsync(() => {
    const f = show([]);
    tick(4000); f.detectChanges();
    expect(f.nativeElement.querySelector('.person')).toBeNull();
    f.destroy();
  }));
});

describe('charts', () => {
  it('picks round steps', () => expect(niceTicks(0, 38)).toEqual([0, 10, 20, 30, 40]));

  it('writes shares as numbers and percentages', () => {
    const f = TestBed.createComponent(Donut);
    f.componentRef.setInput('slices', [{ name: 'Allowed', value: 30, color: 'red' }, { name: 'Stopped', value: 10, color: 'blue' }]);
    f.detectChanges();
    expect(f.nativeElement.querySelector('[role=img]').getAttribute('aria-label')).toContain('Allowed 30, 75%');
  });

  it('stacks columns on one scale', () => {
    const f = TestBed.createComponent(Bars);
    f.componentRef.setInput('rows', [{ label: '9 AM', values: [6, 4] }]);
    f.componentRef.setInput('series', [{ name: 'Allowed', color: 'red' }, { name: 'Stopped', color: 'blue' }]);
    f.componentRef.setInput('stacked', true);
    f.detectChanges();
    const [a, b] = [...f.nativeElement.querySelectorAll('.bar')].map((x: HTMLElement) => parseFloat(x.style.height));
    expect(a + b).toBeLessThanOrEqual(100);
    expect(a / b).toBeCloseTo(1.5);
  });

  it('ranks the largest first', () => {
    const f = TestBed.createComponent(Ranks);
    f.componentRef.setInput('items', [{ name: 'x', value: 1, color: '' }, { name: 'y', value: 5, color: '' }]);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.name').textContent).toBe('y');
  });
});

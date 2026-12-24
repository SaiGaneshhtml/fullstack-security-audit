import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { ClockService } from '../core/clock.service';
import { place, who } from '../core/events';
import { AuditLog } from '../services/audit.service';

const SHIRTS = ['#ff9f43', '#4c7dff', '#f368a0', '#ffd23f', '#9b6bff', '#2ec4b6'];
const EVERY_MS = 3400;
const WALK_MS = 6200;
interface Walker { key: number; ok: boolean; masked: boolean; shirt: string; leaving: boolean }

/**
 * The front door. Each event in the log is a person: the gate opens for the ones who are allowed,
 * and turns the others away. It shows new events first, and repeats recent ones when it is quiet.
 */
@Component({
  selector: 'app-gate',
  standalone: true,
  template: `
    <div class="wall" aria-hidden="true">
      <div class="window"><i [class.moon]="clock.night()"></i></div>
      <div class="plant"></div>
      <div class="sign" [class.no]="sign() && !sign()!.ok" [class.yes]="sign()?.ok"><b>{{ sign()?.title ?? 'Front door' }}</b><span>{{ sign()?.text ?? 'Waiting for the next visitor' }}</span></div>
      <div class="post"><i class="lamp" [class.no]="sign() && !sign()!.ok" [class.yes]="sign()?.ok"></i><i class="arm" [class.up]="sign()?.ok"></i></div>
      <div class="floor"></div>
      @for (w of walkers(); track w.key) {
        <svg class="person" viewBox="0 0 60 110" [class.ok]="w.ok" [class.no]="!w.ok" [class.leaving]="w.leaving">
          <g class="legs"><path d="M24 78v26" /><path d="M36 78v26" /></g>
          <path d="M12 84V56a18 18 0 0136 0v28z" [attr.fill]="w.masked ? '#2b2440' : w.shirt" />
          <circle cx="30" cy="24" r="17" [attr.fill]="w.masked ? '#e9dcff' : '#ffd9b8'" />
          @if (w.masked) { <path d="M12 26a18 20 0 0136 0c-4-6-9-8-18-8s-14 2-18 8z" fill="#2b2440" /><path d="M14 20h32v8q-16 6-32 0z" fill="#2b2440" /><circle cx="26" cy="24" r="2.5" fill="#fff" /><circle cx="38" cy="24" r="2.5" fill="#fff" /> }
          @else { <circle cx="28" cy="23" r="2.3" /><circle cx="39" cy="23" r="2.3" /><path class="smile" d="M29 31q5 4 9 0" /> }
        </svg>
      }
    </div>
    <p class="sr-only" role="status">{{ spoken() }}</p>
  `,
  styleUrl: './gate.css'
})
export class Gate {
  /** Newest first. */
  readonly events = input<AuditLog[]>([]);
  protected readonly clock = inject(ClockService);
  protected readonly walkers = signal<Walker[]>([]);
  protected readonly sign = signal<{ ok: boolean; title: string; text: string } | null>(null);
  /** Read out only what needs attention, not every visitor. */
  protected readonly spoken = computed(() => { const s = this.sign(); return s && !s.ok ? `${s.title}. ${s.text}` : ''; });

  private queue: AuditLog[] = [];
  private seen = new Set<string>();
  private turn = 0;
  private key = 0;
  private timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    effect(() => {
      const events = this.events();
      untracked(() => {
        const fresh = events.filter(e => !this.seen.has(e.id));
        const first = this.seen.size === 0;
        fresh.forEach(e => this.seen.add(e.id));
        // At the start show a few recent ones. After that, everything new goes to the front.
        this.queue = first ? this.mix(fresh) : [...this.queue, ...fresh.reverse()].slice(-4);
      });
    });
    const loop = setInterval(() => this.next(), EVERY_MS);
    this.later(() => this.next(), 300);
    inject(DestroyRef).onDestroy(() => { clearInterval(loop); this.timers.forEach(clearTimeout); });
  }

  /** An opening that shows both sides: someone who gets in, then someone who does not. */
  private mix(events: AuditLog[]): AuditLog[] {
    const ok = events.filter(e => e.status === 'SUCCESS' && e.action !== 'LOGOUT'), no = events.filter(e => e.status === 'FAILED');
    return [ok[0], no[0], ok[1], no[1]].filter(e => e !== undefined);
  }

  private later(run: () => void, ms: number): void {
    const timer = setTimeout(() => { this.timers.delete(timer); run(); }, ms);
    this.timers.add(timer);
  }

  private next(): void {
    if (document.hidden) return;
    const events = this.events();
    const log = this.queue.shift() ?? events[this.turn++ % Math.min(events.length, 12)];
    if (!log) return;
    const ok = log.status === 'SUCCESS';
    const masked = !ok && events.filter(e => e.status === 'FAILED' && place(e) === place(log)).length >= 5;
    const key = ++this.key;
    const name = who(log);
    const walker: Walker = { key, ok, masked, leaving: log.action === 'LOGOUT', shirt: SHIRTS[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % SHIRTS.length] };
    this.walkers.update(list => [...list, walker]);
    const first = name.split(/[ @]/)[0];
    this.later(() => this.sign.set({
      ok,
      title: masked ? 'Guessing passwords' : !ok ? 'Turned away' : log.action === 'LOGOUT' ? `Goodbye, ${first}` : `Welcome, ${first}`,
      text: `${ok ? 'Door opened' : `${log.details?.error ?? 'Not allowed'}, from ${place(log)}`} at ${new Date(log.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
    }), 1750);
    this.later(() => this.walkers.update(list => list.filter(w => w.key !== key)), WALK_MS);
  }
}

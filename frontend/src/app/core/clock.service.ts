import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';

/** Follows the visitor's clock: day colours from 6 to 18, night colours after that. */
@Injectable({ providedIn: 'root' })
export class ClockService {
  readonly now = signal(new Date());
  readonly night = computed(() => this.now().getHours() < 6 || this.now().getHours() >= 18);

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    effect(() => { document.documentElement.dataset['light'] = this.night() ? 'night' : 'day'; });
  }
}

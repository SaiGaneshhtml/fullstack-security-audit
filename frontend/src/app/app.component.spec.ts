import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { ClockService } from './core/clock.service';

describe('AppComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideRouter([])] }));

  it('shows the page for the current address', () => {
    const f = TestBed.createComponent(AppComponent);
    f.detectChanges();
    expect(f.nativeElement.querySelector('router-outlet')).toBeTruthy();
  });

  it('uses day colours by day and night colours after 6 in the evening', () => {
    const f = TestBed.createComponent(AppComponent);
    const clock = TestBed.inject(ClockService);
    for (const [hour, light] of [[5, 'night'], [6, 'day'], [17, 'day'], [18, 'night'], [23, 'night']] as const) {
      clock.now.set(new Date(2026, 0, 1, hour));
      f.detectChanges();
      TestBed.flushEffects();
      expect(document.documentElement.dataset['light']).withContext(`${hour}:00`).toBe(light);
    }
  });
});

import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ClockService } from './core/clock.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />'
})
export class AppComponent {
  /** Created here so day and night colours are right on every page. */
  protected readonly clock = inject(ClockService);
}

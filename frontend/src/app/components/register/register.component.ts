import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DemoLog } from '../../core/demo';
import { AuthService } from '../../services/auth.service';
import { Gate } from '../../ui/gate';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, Gate],
  styleUrl: '../door.css',
  template: `
    <app-gate [events]="sample" />
    <main class="side">
      <div class="box">
        <p class="brand"><img src="favicon.svg" alt="" width="32" height="32" /> Front Desk</p>
        <h1>Create an account</h1>
        @if (auth.hasServer) {
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <form (ngSubmit)="onSubmit()">
            <label>Name <input class="input" name="name" [(ngModel)]="name" autocomplete="name" [disabled]="loading()" /></label>
            <label>Email <input class="input" type="email" name="email" [(ngModel)]="email" autocomplete="email" [disabled]="loading()" /></label>
            <label>Password <input class="input" type="password" name="password" [(ngModel)]="password" autocomplete="new-password" aria-describedby="rule" [disabled]="loading()" /></label>
            <p id="rule" class="small muted">At least 8 characters, with a letter and a number.</p>
            <button class="btn btn-primary wide" [disabled]="loading()">{{ loading() ? 'Creating' : 'Create account' }}</button>
          </form>
        } @else {
          <p class="lead">This copy has no server, so it can't keep accounts. The demo works without one.</p>
        }
        <p class="foot">Already have an account? <a routerLink="/login">Go back to sign in</a></p>
      </div>
    </main>
  `
})
export class RegisterComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly sample = new DemoLog().query({ limit: 40 }).results;
  name = '';
  email = '';
  password = '';
  readonly error = signal('');
  readonly loading = signal(false);

  onSubmit(): void {
    if (!this.name || !this.email || !this.password) return this.error.set('Fill in all three boxes.');
    if (this.password.length < 8 || !/\d/.test(this.password) || !/[a-zA-Z]/.test(this.password)) return this.error.set('The password needs at least 8 characters, with a letter and a number.');
    this.loading.set(true);
    this.error.set('');
    this.auth.register(this.name, this.email, this.password).subscribe({
      next: () => { this.loading.set(false); void this.router.navigate(['/dashboard']); },
      error: err => {
        this.loading.set(false);
        this.error.set(err.status === 0 ? "Can't reach the server. Check that it is running." : err.error?.message || 'The account was not created. Please try again.');
      }
    });
  }
}

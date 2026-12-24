import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DemoLog } from '../../core/demo';
import { AuthService } from '../../services/auth.service';
import { Gate } from '../../ui/gate';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, Gate],
  styleUrl: '../door.css',
  template: `
    <app-gate [events]="sample" />
    <main class="side">
      <div class="box">
        <p class="brand"><img src="favicon.svg" alt="" width="32" height="32" /> Front Desk</p>
        <h1>Know who came through your door</h1>
        <p class="lead">Every sign-in to your app is written down. See who got in, who was turned away, and who is guessing passwords.</p>
        <button type="button" class="btn btn-primary wide" (click)="demo()">View demo</button>
        @if (auth.hasServer) {
          <p class="or">or sign in</p>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <form (ngSubmit)="onSubmit()">
            <label>Email <input class="input" type="email" name="email" [(ngModel)]="email" autocomplete="email" [disabled]="loading()" /></label>
            <label>Password <input class="input" type="password" name="password" [(ngModel)]="password" autocomplete="current-password" [disabled]="loading()" /></label>
            <button class="btn wide" [disabled]="loading()">{{ loading() ? 'Checking' : 'Sign in' }}</button>
          </form>
          <p class="foot">New here? <a routerLink="/register">Create an account</a></p>
        } @else {
          <p class="foot">No sign-up needed. The demo uses sample data made in your browser. <a href="https://github.com/SaiGaneshhtml/fullstack-security-audit">Run the full project from GitHub</a> to use the real server, accounts and database.</p>
        }
      </div>
    </main>
  `
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly sample = new DemoLog().query({ limit: 40 }).results;
  email = '';
  password = '';
  readonly error = signal('');
  readonly loading = signal(false);

  demo(): void {
    this.auth.startDemo();
    void this.router.navigate(['/dashboard']);
  }

  onSubmit(): void {
    if (!this.email || !this.password) return this.error.set('Type your email and password.');
    this.loading.set(true);
    this.error.set('');
    this.auth.login(this.email, this.password).subscribe({
      next: () => { this.loading.set(false); void this.router.navigate(['/dashboard']); },
      error: err => {
        this.loading.set(false);
        this.error.set(err.status === 0 ? "Can't reach the server. Check that it is running." : err.error?.message || 'That did not work. Check your email and password.');
      }
    });
  }
}

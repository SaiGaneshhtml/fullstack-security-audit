import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AuthService } from './services/auth.service';

/** The logbook is only for people who are signed in, or looking at the demo. */
export const signedIn: CanActivateFn = () => inject(AuthService).currentUserValue !== null || inject(Router).createUrlTree(['/login']);
export const signedOut: CanActivateFn = () => inject(AuthService).currentUserValue === null || inject(Router).createUrlTree(['/dashboard']);

export const routes: Routes = [
  { path: 'login', title: 'Front Desk', canActivate: [signedOut], loadComponent: () => import('./components/login/login.component').then(m => m.LoginComponent) },
  { path: 'register', title: 'Create an account | Front Desk', canActivate: [signedOut], loadComponent: () => import('./components/register/register.component').then(m => m.RegisterComponent) },
  { path: 'dashboard', title: 'Logbook | Front Desk', canActivate: [signedIn], loadComponent: () => import('./components/dashboard/dashboard.component').then(m => m.DashboardComponent) },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' }
];

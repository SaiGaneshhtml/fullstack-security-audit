import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { LoginComponent } from './login.component';

function setup(hasServer = true) {
  const auth = { hasServer, login: jasmine.createSpy('login').and.returnValue(of({})), startDemo: jasmine.createSpy('startDemo') };
  TestBed.configureTestingModule({ imports: [LoginComponent], providers: [provideRouter([]), { provide: AuthService, useValue: auth }] });
  const go = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  const f = TestBed.createComponent(LoginComponent);
  f.detectChanges();
  return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement, auth, go };
}

describe('LoginComponent', () => {
  it('opens the demo without a server', () => {
    const { el, auth, go } = setup();
    el.querySelector<HTMLButtonElement>('.btn-primary')!.click();
    expect(auth.startDemo).toHaveBeenCalled();
    expect(go).toHaveBeenCalledWith(['/dashboard']);
  });

  it('hides the form and says why when there is no server', () => {
    const { el } = setup(false);
    expect(el.querySelector('form')).toBeNull();
    expect(el.textContent).toContain('sample data');
  });

  it('asks for both boxes', () => {
    const { c, auth } = setup();
    c.onSubmit();
    expect(c.error()).toBe('Type your email and password.');
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('sends the details and opens the logbook', () => {
    const { c, auth, go } = setup();
    c.email = 'a@example.com'; c.password = 'Password1';
    c.onSubmit();
    expect(auth.login).toHaveBeenCalledWith('a@example.com', 'Password1');
    expect(go).toHaveBeenCalledWith(['/dashboard']);
    expect(c.loading()).toBeFalse();
  });

  it('locks the form while it waits', () => {
    const { f, c, el, auth } = setup();
    auth.login.and.returnValue(new Subject());
    c.email = 'a@example.com'; c.password = 'Password1';
    c.onSubmit();
    f.detectChanges();
    expect(el.querySelector<HTMLButtonElement>('form button')!.disabled).toBeTrue();
  });

  it('shows the reason from the server', () => {
    const { f, c, el, auth } = setup();
    auth.login.and.returnValue(throwError(() => ({ status: 400, error: { message: 'Because' } })));
    c.email = 'a@example.com'; c.password = 'Password1';
    c.onSubmit();
    f.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toBe('Because');
  });

  it('has its own words when the server gives none, or is not there', () => {
    const { c, auth } = setup();
    c.email = 'a@example.com'; c.password = 'Password1';
    auth.login.and.returnValue(throwError(() => ({ status: 500 })));
    c.onSubmit();
    expect(c.error()).toContain('That did not work');
    auth.login.and.returnValue(throwError(() => ({ status: 0 })));
    c.onSubmit();
    expect(c.error()).toContain("Can't reach the server");
  });
});

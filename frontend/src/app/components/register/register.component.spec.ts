import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { RegisterComponent } from './register.component';

function setup(hasServer = true) {
  const auth = { hasServer, register: jasmine.createSpy('register').and.returnValue(of({})), startDemo: jasmine.createSpy('startDemo') };
  TestBed.configureTestingModule({ imports: [RegisterComponent], providers: [provideRouter([]), { provide: AuthService, useValue: auth }] });
  const go = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  const f = TestBed.createComponent(RegisterComponent);
  f.detectChanges();
  return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement, auth, go };
}

describe('RegisterComponent', () => {
  it('explains itself when there is no server', () => {
    const { el } = setup(false);
    expect(el.querySelector('form')).toBeNull();
    expect(el.textContent).toContain('no server');
  });

  it('asks for all three boxes', () => {
    const { c, auth } = setup();
    c.onSubmit();
    expect(c.error()).toBe('Fill in all three boxes.');
    expect(auth.register).not.toHaveBeenCalled();
  });

  for (const password of ['Pass1', 'onlyletters', '1234567890']) {
    it(`refuses the weak password "${password}" before asking the server`, () => {
      const { c, auth } = setup();
      c.email = 'a@example.com'; c.password = 'Password1'; c.name = 'Asha';
      c.password = password;
      c.onSubmit();
      expect(c.error()).toContain('at least 8 characters');
      expect(auth.register).not.toHaveBeenCalled();
    });
  }

  it('sends the details and opens the logbook', () => {
    const { c, auth, go } = setup();
    c.email = 'a@example.com'; c.password = 'Password1'; c.name = 'Asha';
    c.onSubmit();
    expect(auth.register).toHaveBeenCalledWith('Asha', 'a@example.com', 'Password1');
    expect(go).toHaveBeenCalledWith(['/dashboard']);
    expect(c.loading()).toBeFalse();
  });

  it('locks the form while it waits', () => {
    const { f, c, el, auth } = setup();
    auth.register.and.returnValue(new Subject());
    c.email = 'a@example.com'; c.password = 'Password1'; c.name = 'Asha';
    c.onSubmit();
    f.detectChanges();
    expect(el.querySelector<HTMLButtonElement>('form button')!.disabled).toBeTrue();
  });

  it('shows the reason from the server', () => {
    const { f, c, el, auth } = setup();
    auth.register.and.returnValue(throwError(() => ({ status: 400, error: { message: 'Because' } })));
    c.email = 'a@example.com'; c.password = 'Password1'; c.name = 'Asha';
    c.onSubmit();
    f.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toBe('Because');
  });

  it('has its own words when the server gives none, or is not there', () => {
    const { c, auth } = setup();
    c.email = 'a@example.com'; c.password = 'Password1'; c.name = 'Asha';
    auth.register.and.returnValue(throwError(() => ({ status: 500 })));
    c.onSubmit();
    expect(c.error()).toContain('The account was not created');
    auth.register.and.returnValue(throwError(() => ({ status: 0 })));
    c.onSubmit();
    expect(c.error()).toContain("Can't reach the server");
  });
});

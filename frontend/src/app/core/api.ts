declare global {
  interface Window { __AUDIT_API__?: string }
}

/**
 * Address of the API, or null when there is none.
 * On your own computer it is http://localhost:3000/v1. A hosted copy can set window.__AUDIT_API__;
 * without it the site runs on sample data only, and says so.
 */
export function apiBase(): string | null {
  if (window.__AUDIT_API__) return window.__AUDIT_API__.replace(/\/+$/, '');
  return ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000/v1' : null;
}

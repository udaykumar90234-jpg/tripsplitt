// @vitest-environment jsdom
// Renders the real React app (all pages) against the local demo backend and checks the screens show real, calculated data.
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';

// jsdom has no SVG layout engine, so the Leaflet map is stubbed in this test only (it is a real map in the browser).
vi.mock('../src/components/RouteMap.jsx', () => ({ default: () => null }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
vi.spyOn(console, 'error').mockImplementation(() => {});

let App, ToastProvider, AuthProvider, tripId;
beforeAll(async () => {
  ({ default: App } = await import('../src/App.jsx'));
  ({ ToastProvider } = await import('../src/components/Toast.jsx'));
  ({ AuthProvider } = await import('../src/hooks/useAuth.jsx'));
  const { startLocalDemoSession } = await import('../src/services/demoTrip.js');
  tripId = await startLocalDemoSession();
});

async function renderAt(path, waitFor, a11y = false) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => {
    root.render(<MemoryRouter initialEntries={[path]}><ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider></MemoryRouter>);
  });
  for (let i = 0; i < 40 && !el.textContent.includes(waitFor); i++) await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
  const text = el.textContent;
  if (a11y) {
    // WCAG 2.0/2.1 A + AA rules (colour contrast needs real layout, so it is checked by design, not here)
    const res = await axe.run(el, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, rules: { 'color-contrast': { enabled: false } } });
    expect(res.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`)).toEqual([]);
  }
  await act(async () => root.unmount());
  el.remove();
  return text;
}

describe('every page renders with the Rajasthan demo data', () => {
  it('landing page', async () => expect(await renderAt('/', 'Split fairly', true)).toContain('Go to dashboard'));
  it('login and signup', async () => {
    sessionStorage.clear();
    expect(await renderAt('/login', 'Welcome back', true)).toContain('Log in');
    expect(await renderAt('/signup', 'Create your account', true)).toContain('Sign up');
    expect(await renderAt('/dashboard', 'Welcome back')).toContain('Welcome back'); // redirected to login when logged out
    const { startLocalDemoSession } = await import('../src/services/demoTrip.js');
    await startLocalDemoSession();
  });
  it('dashboard', async () => {
    const t = await renderAt('/dashboard', 'Rajasthan Trip', true);
    expect(t).toContain('Ongoing trips');
    expect(t).toContain('DEMO DATA');
  });
  it('trip overview', async () => expect(await renderAt(`/trip/${tripId}`, 'Invite friends', true)).toContain('Aman'));
  it('route planner shows Ajmer between Jaipur and Pushkar', async () => {
    const t = await renderAt(`/trip/${tripId}/route`, 'Route planner', true);
    expect(t.indexOf('Jaipur')).toBeLessThan(t.indexOf('Ajmer'));
    expect(t.indexOf('Ajmer')).toBeLessThan(t.indexOf('Pushkar'));
  });
  it('members', async () => expect(await renderAt(`/trip/${tripId}/members`, 'Neha', true)).toContain('Joined'));
  it('expenses', async () => {
    const t = await renderAt(`/trip/${tripId}/expenses`, 'Scooter rental', true);
    expect(t).toContain('Jaipur hotel booking');
    expect(t).toContain('9,000.00');
  });
  it('balances', async () => {
    const t = await renderAt(`/trip/${tripId}/balances`, 'Live balances', true);
    expect(t).toContain('+₹4,900.00');
    expect(t).toContain('-₹300.00');
  });
  it('settlement with charts and the minimised plan', async () => {
    const t = await renderAt(`/trip/${tripId}/settlement`, 'Settlement plan', true);
    expect(t).toContain('₹2,900.00');
    expect(t).toContain('₹1,700.00');
    expect(t).toContain('Payments needed');
  });
  it('join page rejects an invalid code politely', async () => expect(await renderAt('/join/ZZZZZZ', 'Could not join')).toContain('Invalid join code'));
});

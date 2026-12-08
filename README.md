# TripSplit - Plan together. Split fairly.

Collaborative group trip planner with multi-stop routes and smart expense settlement.
Built solo for the **PromptWars x CodersOfIITP Virtual Vibe Coding Hackathon** (GDG IIT Patna x Hack2Skill).

## 1. Problem being solved
Group trips are hard to plan and harder to settle: different people pay for different things, friends join late or leave early, some costs are shared by only a few people. TripSplit tracks all of it and tells everyone exactly who pays whom, using the fewest payments.

## 2. Aim and objectives
Plan multi-destination trips, invite friends, handle late joiners and early leavers, record and split expenses, show live balances, and produce a fair, minimised settlement.

## 3. Features (all implemented)
- Landing page, dashboard (ongoing/completed trips, recent activity, expense overview, totals), responsive navigation, footer
- Email/password sign up, login, logout, profile, protected pages (Supabase Auth)
- Trips: name, origin, destination, dates, currency (INR/USD/EUR/GBP), 6-character join code + invite link, join an ongoing trip (joining time recorded)
- Roles ADMIN / MEMBER; admin can promote/demote, mark members as left (exit time recorded), reactivate, edit join/exit times, add guest members, close and reopen the trip
- Route planner: any number of stops, add / edit / remove / reorder / insert between stops, per-leg travel mode (car, bus, train, flight, bike, walk), arrival/departure/stay duration/notes, interactive OpenStreetMap map (Leaflet), live sync
- Expenses: 6 categories, equal split and exact-amount split (must add up exactly), fixed/pre-booked expenses, edit, delete (creator or admin), search, filters, list / by-date / by-category views
- Late joiner / early leaver eligibility per expense with admin override
- Live balances (paid, consumed, net, who owes whom)
- Final report: total cost, per-person spending, category pie chart, paid-vs-consumed bar chart, day-wise line chart, minimised settlement plan with self-check
- Pre-filled **Rajasthan demo trip** (labelled DEMO DATA)

### Extra features (all working)
Activity timeline, member avatars, CSV export (expenses and settlement), printable settlement report (Print button), optimistic-lock conflict handling, guest members without accounts, join-code entry on dashboard, route map with mode-coloured legs.

## 4. Technology stack
React 18, Vite, JavaScript, Tailwind CSS, Lucide icons, Recharts, Leaflet + OpenStreetMap, React Router, Supabase (PostgreSQL, Auth, Realtime, Row Level Security), Vitest. No paid service is required.

## 5. Folder structure
```
src/components  reusable UI (Navbar, Sidebar, Modal, Button, ExpenseForm, RouteMap ...)
src/pages       Landing, Login, Signup, Dashboard, CreateTrip, TripDetails, RoutePlanner, Members, Expenses, Balances, Settlement ...
src/services    supabase.js, backend.js (picks Supabase or local demo), tripService, expenseService, memberService, localBackend, supabaseBackend, demoTrip
src/utils       splitExpenses, expenseCalculations, settlement, route, money, dateHelpers
src/hooks       useAuth, useTrip (live data)
supabase/schema.sql   full database + RLS + functions
tests/          unit, end-to-end service and UI smoke tests
```

## 6. Run locally
See `SETUP_GUIDE.md` (step by step for Windows). Short version:
```
npm install
npm run dev
```
Without `.env` the app runs in **LOCAL DEMO MODE**: data is stored only in your browser's localStorage. It is NOT a shared database and different devices do not see each other's data. Two tabs of the same browser do sync, and each tab has its own login, so you can test collaboration locally. For real multi-user use, configure Supabase.

## 7. Supabase configuration, environment variables and database setup
1. Create a free project at supabase.com.
2. SQL Editor > paste all of `supabase/schema.sql` > Run.
3. Authentication > Providers > Email: for easy testing turn **off** "Confirm email".
4. Project Settings > API: copy the Project URL and the **anon public** key.
5. Copy `.env.example` to `.env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
Never use or commit the service_role key. `.env` is git-ignored.

## 8. How the logic works
**Money**: stored as integer paise/cents. No floating point maths. No AI is used for any calculation.

**Expense splitting** (`splitExpenses.js`): equal split gives everyone `floor(total/n)` and hands the leftover paise out one each in a fixed order, so shares always add up exactly. Exact split is rejected unless every amount is positive and the sum equals the total.

**Late joiners / early leavers** (`expenseCalculations.js`): each member has `joinedAt` and `leftAt`. A member is eligible for an expense only when `joinedAt <= expense time <= leftAt`. Ineligible members are blocked unless an admin explicitly overrides (stored per share). Shares are saved per expense, so later changes to join/exit times never rewrite history. The database enforces the same rule with a trigger.

**Balances**: net = total paid - total consumed. A payer who is also in the split is never charged to themselves because their share is simply subtracted from what they paid.

**Settlement** (`settlement.js`): balances are partitioned into the maximum number of groups that sum to zero (exact bitmask DP up to 16 people), then inside each group the largest debtor pays the largest creditor. This minimises the number of payments, is deterministic, and a verification step confirms every balance ends at exactly zero.

**Concurrent edits**: expenses carry a version number; saving a stale version is rejected with a clear message (database function `save_expense` does this atomically in one transaction). Route stops update only the changed fields, and inserted stops use fractional positions, so simultaneous edits do not overwrite each other.

## 9. Demo trip (official scenario)
Dashboard > "Load demo" (or on the landing page in local mode "See the Rajasthan demo"). Contains Delhi > Jaipur > Ajmer (inserted Day 3) > Pushkar > Udaipur, members Aman, Riya, Karan and Neha (joined Day 4), the hotel (INR 9,000), dinner (2,400) and scooter (1,200). Neha is only charged for the scooter. Calculated settlement: Riya pays Aman 1,700; Karan pays Aman 2,900; Neha pays Aman 300. Close the trip on the Settlement page to see the final report. In Supabase mode you play Aman and the other three are guest members.

## 10. Tests
```
npm test
```
`npm run lint` (ESLint, clean) and `npm test` (49 tests): equal/exact splits, uneven rounding, late joiner, early leaver, partial participation, circular debts, settlement minimisation (randomised), route insertion/reordering, the official scenario end to end through the real services, version conflicts, closed-trip rules, rendering of every page, and an automated axe-core WCAG 2.x A/AA accessibility scan of 10 screens (colour contrast is not machine-checked in jsdom).

## 10b. Security, accessibility and efficiency
- **Security:** Row Level Security on every table; only the public anon key in the frontend; `.env` git-ignored; security headers and a strict Content-Security-Policy in `vercel.json` / `netlify.toml`; database triggers re-check split totals, eligibility and last-admin rules; SECURITY DEFINER functions pin `search_path`; join and save RPCs are not callable by anonymous users; map popups are HTML-escaped; local demo mode stores only salted SHA-256 password hashes.
- **Accessibility:** skip link, landmarks, labelled form fields and icon buttons, focus-visible outlines, modal focus trap and focus restore, keyboard-usable controls, reduced-motion support, automated axe-core scan in the test suite.
- **Efficiency:** route-level code splitting (lazy pages) and separate vendor chunks for React, charts, maps and Supabase; balances and settlement computed in memory with exact integer maths; CI workflow in `.github/workflows/ci.yml` runs lint, tests and build.

## 10c. Open-source libraries declared
React, Vite, Tailwind CSS, Lucide, Recharts, Leaflet, OpenStreetMap tiles, React Router, Supabase JS, Vitest, ESLint, axe-core (all open source). All application code was written for this hackathon.

## 11. Deployment
`npm run build` creates `dist/`. Vercel or Netlify: import the GitHub repo, build command `npm run build`, output `dist`, and add the two `VITE_SUPABASE_*` environment variables. `vercel.json` and `netlify.toml` already handle page refreshes. A public URL only exists after YOU deploy.

## 12. Known limitations
- Local demo mode is single-browser only (not a real shared database).
- The Supabase SQL and the live Supabase code path could not be run against a real Supabase project in the build environment; test it once after setup (SETUP_GUIDE section 7).
- UI was verified by automated rendering tests, not by manual visual checks on real phones; no screenshots are included (add yours to `screenshots/`).
- Route lines on the map are straight lines, not road directions. Unknown place names use OpenStreetMap Nominatim, which needs internet.
- Receipt uploads, budgets and place suggestions are not implemented.

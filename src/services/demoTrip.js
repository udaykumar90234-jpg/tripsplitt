// Builds the official Rajasthan sample scenario through the SAME service functions the UI uses.
import backend, { isSupabaseConfigured } from './backend.js';
import { saveExpense } from './expenseService.js';
import { knownCoords } from './geocode.js';
import { positionAfter } from '../utils/route.js';

const T = (day, hm) => new Date(`2026-12-0${day}T${hm}:00+05:30`).toISOString();

export async function loadDemoTrip() {
  const tripId = await backend.createTrip({
    name: 'Rajasthan Trip', origin: 'Delhi', destination: 'Udaipur', startDate: '2026-12-01', endDate: '2026-12-06', currency: 'INR', isDemo: true,
  });
  let b = await backend.getBundle(tripId);
  await backend.updateMember(b.members[0].id, { displayName: 'Aman', joinedAt: T(1, '08:00') });
  await backend.addGuest(tripId, { displayName: 'Riya', joinedAt: T(1, '08:00') });
  await backend.addGuest(tripId, { displayName: 'Karan', joinedAt: T(1, '08:00') });

  const stopDefs = [
    ['Delhi', 'car', null, T(1, '07:00')],
    ['Jaipur', 'train', T(1, '12:00'), T(3, '09:00')],
    ['Pushkar', 'car', T(3, '15:00'), T(5, '08:00')],
    ['Udaipur', 'bus', T(5, '18:00'), T(6, '18:00')],
  ];
  for (const [i, [name, mode, arr, dep]] of stopDefs.entries()) {
    await backend.saveStop(tripId, { name, position: i + 1, travelMode: mode, arrivalAt: arr, departureAt: dep, notes: '', ...(knownCoords(name) || {}) });
  }
  // Day 3: insert Ajmer between Jaipur and Pushkar
  b = await backend.getBundle(tripId);
  const jaipur = b.stops.find((s) => s.name === 'Jaipur');
  await backend.saveStop(tripId, {
    name: 'Ajmer', position: positionAfter(b.stops, jaipur.id), travelMode: 'car', arrivalAt: T(3, '12:30'), departureAt: T(3, '14:00'),
    notes: 'Added on Day 3 - visit Ajmer Sharif Dargah', ...knownCoords('Ajmer'),
  });

  // Day 4: Neha joins through the invitation link (joining time recorded)
  await backend.addGuest(tripId, { displayName: 'Neha', joinedAt: T(4, '09:00') });
  b = await backend.getBundle(tripId);
  const id = (n) => b.members.find((m) => m.name === n).id;
  const all3 = [id('Aman'), id('Riya'), id('Karan')];
  const common = { method: 'equal', exact: {}, overrides: {}, notes: '' };
  await saveExpense(tripId, { ...common, title: 'Jaipur hotel booking', amountMinor: 900000, category: 'stay', spentAt: T(1, '10:00'), payerId: id('Aman'), participantIds: all3, isFixed: true, fixedKind: 'Hotel booking' }, b.members, true);
  await saveExpense(tripId, { ...common, title: 'Dinner in Jaipur', amountMinor: 240000, category: 'food', spentAt: T(2, '20:30'), payerId: id('Riya'), participantIds: all3 }, b.members, true);
  await saveExpense(tripId, { ...common, title: 'Scooter rental', amountMinor: 120000, category: 'transport', spentAt: T(4, '11:00'), payerId: id('Karan'), participantIds: [...all3, id('Neha')] }, b.members, true);
  return tripId;
}

/** Local demo mode only: one click for evaluators. Creates/uses a demo account and loads the sample trip. */
export async function startLocalDemoSession() {
  if (isSupabaseConfigured) throw new Error('Demo shortcut is only available in local demo mode.');
  const creds = { name: 'Aman (Demo Admin)', email: 'demo@tripsplit.local', password: 'demo-1234' };
  try {
    await backend.signIn(creds);
  } catch {
    await backend.signUp(creds);
  }
  const trips = await backend.listMyTrips();
  const existing = trips.find((t) => t.trip.isDemo);
  return existing ? existing.trip.id : loadDemoTrip();
}

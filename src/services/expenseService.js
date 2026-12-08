import backend from './backend.js';
import { validateExpense } from '../utils/expenseCalculations.js';

/**
 * Validates (deterministic rules: split totals, eligibility, admin override) and then saves.
 * form: { id?, version?, title, amountMinor, category, spentAt, payerId, method, participantIds, exact, overrides, isFixed, fixedKind, notes }
 */
export async function saveExpense(tripId, form, members, isAdmin) {
  const result = validateExpense(form, members, isAdmin);
  if (!result.ok) throw new Error(result.errors[0]);
  return backend.saveExpense(tripId, {
    id: form.id, version: form.version, title: form.title.trim(), amountMinor: form.amountMinor, category: form.category,
    spentAt: form.spentAt, payerId: form.payerId, splitMethod: form.method, isFixed: Boolean(form.isFixed),
    fixedKind: form.isFixed ? form.fixedKind || 'Other booking' : '', notes: form.notes || '', participants: result.participants,
  });
}
export const deleteExpense = (id) => backend.deleteExpense(id);

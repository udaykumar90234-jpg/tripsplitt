import backend from './backend.js';
export const { addGuest, updateMember } = backend;
/** Mark a member as having left (records the exit time) or reactivate them. */
export const markLeft = (memberId, atIso = new Date().toISOString()) => backend.updateMember(memberId, { leftAt: atIso });
export const reactivate = (memberId) => backend.updateMember(memberId, { leftAt: null });
export const setRole = (memberId, role) => backend.updateMember(memberId, { role });

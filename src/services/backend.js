import { isSupabaseConfigured } from './supabase.js';
import * as local from './localBackend.js';
import * as remote from './supabaseBackend.js';

/** One interface, two implementations: Supabase when configured, otherwise the local demo backend. */
const backend = isSupabaseConfigured ? remote : local;
export default backend;
export { isSupabaseConfigured };
export const resetLocalDemo = () => local.resetDemoData();

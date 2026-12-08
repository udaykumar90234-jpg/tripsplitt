import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthChange } from '../services/authService.js';

const Ctx = createContext({ user: null, ready: false });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, ready: false });
  useEffect(() => onAuthChange((user) => setState({ user, ready: true })), []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

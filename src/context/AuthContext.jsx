import { createContext, useState, useEffect, useCallback } from 'react';
import { get, onValue } from 'firebase/database';
import { beerpongRef } from '../config/firebase';
import { sha256 } from '../utils/hash';

export const AuthContext = createContext(null);

const SESSION_KEY = 'beerpong_auth';

function loadSession() {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return { role: 'spectator', user: null, isAdmin: false };
}

function saveSession(state) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadSession);
  const [players, setPlayers] = useState(null);

  useEffect(() => {
    const unsubscribe = onValue(beerpongRef('players'), (snap) => {
      setPlayers(snap.val());
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    saveSession(auth);
  }, [auth]);

  const loginAsParticipant = useCallback(async (username, pin) => {
    if (!players) throw new Error('Players data not loaded yet');

    const pinHash = await sha256(pin);
    const entries = Object.entries(players);
    const match = entries.find(
      ([, p]) => p.username?.toLowerCase() === username.toLowerCase() && p.pin_hash === pinHash
    );

    if (!match) throw new Error('Invalid username or PIN');

    const [playerId, player] = match;
    const newAuth = {
      role: 'participant',
      user: { playerId, ...player },
      isAdmin: player.is_admin || false,
    };
    setAuth(newAuth);
    return newAuth;
  }, [players]);

  const loginAsAdmin = useCallback(async (password) => {
    const passwordHash = await sha256(password);
    const snap = await get(beerpongRef('config/admin_password_hash'));
    const storedHash = snap.val();

    if (!storedHash || passwordHash !== storedHash) {
      throw new Error('Invalid admin password');
    }

    setAuth((prev) => ({
      ...prev,
      isAdmin: true,
      role: prev.role === 'participant' ? 'participant' : 'admin',
    }));
  }, []);

  const logout = useCallback(() => {
    setAuth({ role: 'spectator', user: null, isAdmin: false });
    sessionStorage.removeItem(SESSION_KEY);
  }, []);

  return (
    <AuthContext.Provider value={{ ...auth, loginAsParticipant, loginAsAdmin, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

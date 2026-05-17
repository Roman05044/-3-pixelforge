import { create } from 'zustand';

interface AuthState {
  isAuthenticated: boolean;
  user: {
    id: string;
    email: string;
    displayName: string;
    photoURL: string;
  } | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, user: AuthState['user']) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  user: null,
  token: localStorage.getItem('pf_token'),
  isLoading: false,

  login: (token, user) => {
    localStorage.setItem('pf_token', token);
    set({ isAuthenticated: true, token, user, isLoading: false });
  },

  logout: () => {
    localStorage.removeItem('pf_token');
    set({ isAuthenticated: false, token: null, user: null });
  },

  setLoading: (isLoading) => set({ isLoading }),
}));

import { create } from 'zustand';
import type { PublicUser } from '@/types/api';

// 只存登录用户对象（守则 7.1）。服务端数据一律放 TanStack Query，禁止进 store。
interface AuthState {
  user: PublicUser | null;
  setUser: (user: PublicUser) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  clear: () => set({ user: null }),
}));

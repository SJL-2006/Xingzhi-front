import { http } from './client';
import { EP } from './endpoints';
import type { PublicUser } from '@/types/api';

export interface AuthSuccess {
  status: string;
  message: string;
  user: PublicUser;
}

export const authApi = {
  login: (username: string, password: string) =>
    http.post<AuthSuccess>(EP.login, { username, password }),

  register: (username: string, password: string, passwordConfirm: string) =>
    http.post<AuthSuccess>(EP.register, {
      username,
      password,
      password_confirm: passwordConfirm,
    }),

  logout: () => http.post<{ status: string; message: string }>(EP.logout),

  me: () => http.get<{ status: string; user: PublicUser }>(EP.me),
};

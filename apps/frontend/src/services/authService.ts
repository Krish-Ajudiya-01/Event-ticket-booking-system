import type { User } from '../types';
import { api } from './api';

export interface AuthResponse {
  user: User;
  token: string;
}

export const authService = {
  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const res = await api.post('/auth/login', payload);
    return res.data.data;
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    const res = await api.post('/auth/register', payload);
    return res.data.data;
  },

  async me(): Promise<User> {
    const res = await api.get('/auth/me');
    return res.data.data.user;
  },
};

import api from './axios';

export interface User {
  id: number;
  email: string;
  username: string;
}

export interface Preferences {
  weightUnit: 'lbs' | 'kg';
  theme: 'light' | 'dark' | 'system';
}

export const authApi = {
  signup: (data: { email: string; username: string; password: string }) =>
    api.post<{ token: string; user: User }>('/auth/signup', data).then(r => r.data),

  login: (data: { email: string; password: string }) =>
    api.post<{ token: string; user: User }>('/auth/login', data).then(r => r.data),

  me: () =>
    api.get<{ user: User; preferences: Preferences }>('/auth/me').then(r => r.data),

  updatePreferences: (data: Partial<Preferences>) =>
    api.patch<Preferences>('/auth/preferences', data).then(r => r.data),
};

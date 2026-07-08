

import { api } from './api';

export const authLogin = async (username, password) => {
  const { data } = await api.post('/auth/login', { username, password });
  return data;
};

export const authRegister = async (userData) => {
  const { data } = await api.post('/auth/register', userData);
  return data;
};

export const authChangePassword = async (oldPassword, newPassword) => {
  const { data } = await api.put('/auth/password', { oldPassword, newPassword });
  return data;
};

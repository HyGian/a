

import { api } from './api';

export const dashboardService = {
  
  getSummary: async () => {
    const { data } = await api.get('/dashboard/summary');
    return data;
  },
  
  getStats: async () => {
    const { data } = await api.get('/logs/stats');
    return data;
  },
  
  getTopAttackIPs: async (limit = 10) => {
    const { data } = await api.get('/logs/top-ips', { params: { limit } });
    return data;
  },
  
  getTrafficData: async ({ hours = 24 } = {}) => {
    const { data } = await api.get('/logs/logs', { params: { limit: 100 } });
    return data;
  },
};



import { api } from './api';

export const logService = {
  
  getLogs: async (filters = {}) => {
    const params = { limit: filters.limit || 20 };
    if (filters.startDate) params.from = filters.startDate;
    if (filters.endDate) params.to = filters.endDate;
    if (filters.keyword) params.action = filters.keyword;
    const { data } = await api.get('/logs/logs', { params });
    return { logs: Array.isArray(data) ? data : data.logs || [] };
  },
  
  listAttackLogs: async (params = {}) => {
    const { data } = await api.get('/logs/logs', { params });
    return data;
  },
  
  getAttackStats: async () => {
    const { data } = await api.get('/logs/stats');
    return data;
  },
  
  getTopIPs: async () => {
    const { data } = await api.get('/logs/top-ips');
    return data;
  },
  
  syncLogs: async () => {
    const { data } = await api.post('/logs/sync');
    return data;
  },
};

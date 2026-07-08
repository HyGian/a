

import { api } from './api';

export const listRules = async () => {
  const { data } = await api.get('/rules');
  return data;
};

export const createRule = async (ruleData) => {
  const { data } = await api.post('/rules', ruleData);
  return data;
};

export const updateRule = async (id, ruleData) => {
  const { data } = await api.put(`/rules/${id}`, ruleData);
  return data;
};

export const deleteRule = async (id) => {
  await api.delete(`/rules/${id}`);
};

export const toggleRuleStatus = async (id, status) => {
  const { data } = await api.patch(`/rules/${id}/status`, { is_active: status });
  return data;
};

export const getLiveRules = async () => {
  const { data } = await api.get('/rules/iptables');
  return data;
};

export const getHistory = async (limit = 50) => {
  const { data } = await api.get(`/rules/history?limit=${limit}`);
  return data;
};



import { useState, useEffect } from 'react';
import { listRules, createRule, updateRule, deleteRule as apiDeleteRule, toggleRuleStatus } from '../services/ruleService';

export default function useRules() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRules = async () => {
    setLoading(true);
    try {
      const data = await listRules();
      setRules(data);
    } catch (error) {
      console.error('Lỗi tải rules:', error);
    } finally {
      setLoading(false);
    }
  };

  const addRule = async (ruleData) => {
    const newRule = await createRule(ruleData);
    setRules((prev) => [...prev, newRule]);
    return newRule;
  };

  const editRule = async (id, ruleData) => {
    await updateRule(id, ruleData);
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...ruleData } : r)));
  };

  const deleteRule = async (id) => {
    await apiDeleteRule(id);
    setRules((prev) => prev.filter((rule) => rule.id !== id));
  };

  const toggleRule = async (id, isActive) => {
    await toggleRuleStatus(id, isActive);
    setRules((prev) => prev.map((rule) => (rule.id === id ? { ...rule, is_active: isActive } : rule)));
  };

  useEffect(() => {
    fetchRules();
  }, []);

  return { rules, loading, fetchRules, addRule, editRule, deleteRule, toggleRule };
}

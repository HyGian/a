import { useState, useEffect, useCallback } from 'react';
import { logService } from '../services/logService';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import LogViewer from '../components/logs/LogViewer';
import Loading from '../components/common/Loading';

const LogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({});
  const [filters, setFilters] = useState({
    level: '', startDate: '', endDate: '', keyword: '',
    page: 1, limit: 20,
  });
  const { clearAlert, addToast } = useToast();

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await logService.getLogs(filters);
      setLogs(data.logs || []);
      setPagination(data.pagination || {});
    } catch (err) {
      setError(err.message || 'Không thể tải logs');
    } finally { setLoading(false); }
  }, [JSON.stringify(filters)]);

  useEffect(() => {
    fetchLogs();
    clearAlert();
    localStorage.setItem('fw_last_seen', new Date().toISOString());
  }, [fetchLogs]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await api.post('/logs/sync');
      addToast('Đồng bộ hoàn tất!', 'success', 3000);
      await fetchLogs();
    } catch (err) {
      addToast('Lỗi đồng bộ', 'error', 4000);
    } finally { setSyncing(false); }
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  if (loading) return <Loading size="lg" text="Đang tải logs..." />;
  if (error) return <div className="text-red-500 text-center py-12">{error}</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-900">Logs</h1>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50"
        >
          {syncing ? 'Đang đồng bộ...' : 'Đồng bộ'}
        </button>
      </div>
      <LogViewer
        logs={logs} pagination={pagination} filters={filters}
        onFilterChange={handleFilterChange} onRefresh={fetchLogs}
      />
    </div>
  );
};

export default LogsPage;

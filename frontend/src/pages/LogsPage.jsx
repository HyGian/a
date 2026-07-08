import { useState, useEffect, useCallback } from 'react';
import { logService } from '../services/logService';
import { useToast } from '../contexts/ToastContext';
import LogViewer from '../components/logs/LogViewer';
import Loading from '../components/common/Loading';

const LogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    startDate: '', endDate: '', keyword: '', page: 1, limit: 20,
  });
  const { clearAlert } = useToast();

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await logService.getLogs(filters);
      setLogs(data.logs || []);
    } catch (err) {
      setError(err.message || 'Không thể tải logs');
    } finally { setLoading(false); }
  }, [JSON.stringify(filters)]);

  useEffect(() => {
    fetchLogs();
    clearAlert();
  }, [fetchLogs]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  if (loading) return <Loading size="lg" text="Đang tải logs..." />;
  if (error) return <div className="text-red-500 text-center py-12">{error}</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">Logs</h1>
      <LogViewer
        logs={logs} filters={filters}
        onFilterChange={handleFilterChange} onRefresh={fetchLogs}
      />
    </div>
  );
};

export default LogsPage;

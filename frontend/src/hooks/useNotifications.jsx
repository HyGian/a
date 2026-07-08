import { useEffect, useRef, useCallback } from 'react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';

export default function useNotifications() {
  const { addToast, setAlertInfo, alertInfo } = useToast();
  const prevTotal = useRef(
    parseInt(localStorage.getItem('fw_notify_last_total') || '0', 10)
  );
  const browserNotify = useRef(false);
  const firstCheck = useRef(true);

  const requestBrowserPermission = useCallback(async () => {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') { browserNotify.current = true; return; }
    if (Notification.permission === 'denied') return;
    const result = await Notification.requestPermission();
    browserNotify.current = result === 'granted';
    if (browserNotify.current) {
      addToast('Th\u00F4ng b\u00E1o desktop \u0111\u00E3 \u0111\u01B0\u1EE3c b\u1EADt!', 'success', 3000);
    }
  }, [addToast]);

  const checkAndNotify = useCallback(async () => {
    try {
      const { data } = await api.get('/logs/stats');
      const total = Array.isArray(data)
        ? data.reduce((s, x) => s + (x.count || 0), 0)
        : (data?.totalAttacks || data?.total || 0);
      const newCount = total - prevTotal.current;

      if (newCount > 0 && !firstCheck.current) {
        addToast(`${newCount} cu\u1ED9c t\u1EA5n c\u00F4ng m\u1EDBi \u0111\u01B0\u1EE3c ph\u00E1t hi\u1EC7n`, 'alert', 8000);
        setAlertInfo({ count: total, lastSeen: new Date().toISOString() });

        if (browserNotify.current) {
          try {
            new Notification('Firewall Alert', {
              body: `${newCount} cu\u1ED9c t\u1EA5n c\u00F4ng m\u1EDBi \u0111\u01B0\u1EE3c ph\u00E1t hi\u1EC7n`,
              icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🔥</text></svg>',
              tag: 'firewall-alert',
            });
          } catch (_) {}
        }
      } else if (!firstCheck.current && prevTotal.current > 0) {
        setAlertInfo({ count: total, lastSeen: localStorage.getItem('fw_last_seen') || null });
      }

      firstCheck.current = false;
      prevTotal.current = total;
      localStorage.setItem('fw_notify_last_total', String(total));
    } catch (_) {}
  }, [addToast, setAlertInfo]);

  useEffect(() => {
    checkAndNotify();
    const interval = setInterval(checkAndNotify, 30000);
    return () => clearInterval(interval);
  }, [checkAndNotify]);

  return { alertCount: alertInfo.count, requestPermission: requestBrowserPermission };
}

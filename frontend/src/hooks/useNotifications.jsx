import { useEffect, useRef, useCallback } from 'react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';

const ALERT_CLEAR_TIMEOUT = 10 * 60 * 1000;

export default function useNotifications() {
  const { addToast, setAlertInfo, alertInfo } = useToast();
  const prevHash = useRef(localStorage.getItem('fw_alert_hash') || '');
  const browserNotify = useRef(false);
  const clearTimer = useRef(null);

  const doDesktopNotify = useCallback((title, body) => {
    if (!browserNotify.current) return;
    try {
      new Notification(title, {
        body,
        icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🔥</text></svg>',
        tag: 'firewall-alert',
      });
    } catch (_) {}
  }, []);

  const requestBrowserPermission = useCallback(async () => {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') { browserNotify.current = true; return; }
    if (Notification.permission === 'denied') return;
    const result = await Notification.requestPermission();
    browserNotify.current = result === 'granted';
    if (browserNotify.current) {
      addToast('Thông báo desktop đã được bật', 'success', 3000);
    }
  }, [addToast]);

  const startClearTimer = useCallback(() => {
    if (clearTimer.current) clearTimeout(clearTimer.current);
    clearTimer.current = setTimeout(() => {
      setAlertInfo({ count: 0, lastSeen: null });
      localStorage.removeItem('fw_notify_pending');
      localStorage.removeItem('fw_last_seen');
    }, ALERT_CLEAR_TIMEOUT);
  }, [setAlertInfo]);

  const checkAlertHash = useCallback(async () => {
    try {
      const { data } = await api.get('/alert/hash');
      const hash = data?.currentHash || data?.hash || '';
      if (!hash) return;

      if (!prevHash.current) {
        prevHash.current = hash;
        localStorage.setItem('fw_alert_hash', hash);
        return;
      }

      if (hash === prevHash.current) return;
      prevHash.current = hash;
      localStorage.setItem('fw_alert_hash', hash);

      const resp = await api.get('/alert/latest');
      const alert = resp.data;
      const entries = alert?.recent || alert?.entries || [];
      const count = entries.length;
      const total = alert?.total24h || count;
      if (count === 0) return;

      const lastEntry = entries[0];
      const msg = lastEntry
        ? `${lastEntry.attack_type || 'Tấn công'} từ ${(lastEntry.source_ip || '').substring(0, 20)}`
        : `${count} cuộc tấn công mới`;

      addToast(`${count} tấn công mới: ${msg}`, 'alert', 8000);
      setAlertInfo({ count: total, lastSeen: new Date().toISOString() });
      doDesktopNotify('Firewall Alert', `${count} cuộc tấn công mới được phát hiện`);
      startClearTimer();
    } catch (_) {}
  }, [addToast, setAlertInfo, doDesktopNotify, startClearTimer]);

  const markAsRead = useCallback(() => {
    setAlertInfo({ count: 0, lastSeen: null });
    if (clearTimer.current) {
      clearTimeout(clearTimer.current);
      clearTimer.current = null;
    }
  }, [setAlertInfo]);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'granted') {
      browserNotify.current = true;
    }
    checkAlertHash();
    const interval = setInterval(checkAlertHash, 30000);
    return () => clearInterval(interval);
  }, []);

  return { alertCount: alertInfo.count, requestPermission: requestBrowserPermission, markAsRead };
}

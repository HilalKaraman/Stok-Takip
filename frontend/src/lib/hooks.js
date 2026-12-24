import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from './api';

// Adresteki veriyi getirir; `reload` ile ve her yeni sayfa ziyaretinde tazelenir.
// `url` boşsa istek atılmaz. Eski yanıtlar yok sayılır.
export function useLoad(url, params) {
  const [state, setState] = useState({});
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([url, params]);
  const { key: visit } = useLocation();

  useEffect(() => {
    let isStale = false;
    const [requestUrl, requestParams] = JSON.parse(key);
    if (!requestUrl) return undefined;
    api.get(requestUrl, requestParams ?? {})
      .then((data) => !isStale && setState({ key, data }))
      .catch((error) => !isStale && setState({ key, error: error.message }));
    return () => { isStale = true; };
  }, [key, version, visit]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const current = state.key === key ? state : {};
  return { data: current.data ?? null, error: current.error ?? null, reload };
}

// Bir kaydetme işlemini çalıştırır; çift tıklamayı engeller ve sonucu bildirir.
export function useAction() {
  const [isBusy, setBusy] = useState(false);
  const run = async (action, successMessage) => {
    setBusy(true);
    try {
      await action();
      if (successMessage) toast.success(successMessage);
      return true;
    } catch (error) {
      toast.error(error.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [isBusy, run];
}

export function useStoredState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value]);
  return [value, setValue];
}

export function useDebounced(value, delayMs = 200) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

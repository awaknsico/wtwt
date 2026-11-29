import { useCallback, useState } from 'react';

const DATA_SAVER_KEY = 'wtwt-data-saver';

export function useDataSaver() {
  const [dataSaver, setDataSaverState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(DATA_SAVER_KEY) === 'true';
  });

  const setDataSaver = useCallback((enabled: boolean) => {
    setDataSaverState(enabled);
    if (typeof window !== 'undefined') {
      localStorage.setItem(DATA_SAVER_KEY, String(enabled));
    }
  }, []);

  const toggleDataSaver = useCallback(() => {
    setDataSaver(!dataSaver);
  }, [dataSaver, setDataSaver]);

  return {
    dataSaver,
    setDataSaver,
    toggleDataSaver,
  };
}

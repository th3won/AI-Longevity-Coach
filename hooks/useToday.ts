import { useEffect, useState } from 'react';
import { toDay } from '../services/days';

/** Today's date, kept right while the page stays open past midnight. */
export const useToday = () => {
  const [today, setToday] = useState(() => toDay(new Date()));

  useEffect(() => {
    const update = () => setToday(toDay(new Date()));
    const timer = setInterval(update, 30_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return today;
};

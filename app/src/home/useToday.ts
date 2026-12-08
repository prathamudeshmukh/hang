import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { nextUpNextChange } from '@/upNext/upNextDay';
import { nextGreetingChange } from './homeCopy';

function msUntilNextMidnight(now: Date): number {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() - now.getTime();
}

/**
 * Now, refreshed when the app comes back to the front, at local midnight, when the greeting turns over and when Up next's
 * day or half of it does (04:00, 18:00), so none of them go stale on a Home left open.
 */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(new Date());
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const untilGreeting = nextGreetingChange(today).getTime() - today.getTime();
    const untilUpNext = nextUpNextChange(today).getTime() - today.getTime();
    const timer = setTimeout(() => setToday(new Date()), Math.min(msUntilNextMidnight(today), untilGreeting, untilUpNext));
    return () => clearTimeout(timer);
  }, [today]);

  return today;
}

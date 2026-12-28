import { useSyncExternalStore } from 'react';

import { nextPlanWeekTime, planWeekStart } from './planData';

function currentWeek() {
  return planWeekStart(new Date());
}

function subscribeToWeek(change: () => void) {
  let timer: number;
  function sync() {
    window.clearTimeout(timer);
    change();
    const now = new Date();
    timer = window.setTimeout(sync, Math.max(100, nextPlanWeekTime(now) - now.getTime() + 100));
  }
  sync();
  document.addEventListener('visibilitychange', sync);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', sync);
  };
}

export function usePlanWeek(initialWeek: string) {
  return useSyncExternalStore(subscribeToWeek, currentWeek, () => initialWeek);
}

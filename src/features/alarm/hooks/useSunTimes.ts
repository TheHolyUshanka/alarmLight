import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { HomeCity } from '../homeCity';
import { msUntilNextCityMidnight, PLACEHOLDER_SUN_TIMES, sunTimesFor } from '../utils/sunTimes';
import type { SunTimes } from '../types';

/** Today's sunset and sunrise for `city`. Placeholder times until a home city is chosen. */
export function useSunTimes(city: HomeCity | null): SunTimes {
  const [times, setTimes] = useState<SunTimes>(PLACEHOLDER_SUN_TIMES);

  useEffect(() => {
    if (!city) {
      setTimes(PLACEHOLDER_SUN_TIMES);
      return;
    }

    const update = () => setTimes(sunTimesFor(new Date(), city));
    update();

    let timer: ReturnType<typeof setTimeout>;
    const scheduleNextDay = () => {
      timer = setTimeout(() => {
        update();
        scheduleNextDay();
      }, msUntilNextCityMidnight(city.timeZone));
    };
    scheduleNextDay();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [city]);

  return times;
}

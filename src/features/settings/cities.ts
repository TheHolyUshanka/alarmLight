import { cityMapping, type CityData } from 'city-timezones';

import type { HomeCity } from '@features/alarm/homeCity';

const POPULAR_LIMIT = 40;
const RESULT_LIMIT = 50;

function hasTimeZone(city: CityData): city is CityData & { timezone: string } {
  return typeof city.timezone === 'string' && city.timezone.trim().length > 0;
}

// Build the search index only when someone opens the picker.
let index: { city: CityData; text: string }[] | undefined;

export function searchCities(query: string): CityData[] {
  index ??= cityMapping
    .filter(hasTimeZone)
    .sort((a, b) => b.pop - a.pop)
    .map((city) => ({
      city,
      text: [city.city, city.city_ascii, city.province, city.country].join(' ').toLowerCase(),
    }));
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const limit = terms.length ? RESULT_LIMIT : POPULAR_LIMIT;
  const matches: CityData[] = [];
  for (const item of index) {
    if (terms.every((term) => item.text.includes(term))) matches.push(item.city);
    if (matches.length === limit) break;
  }
  return matches;
}

export function cityListKey(city: CityData): string {
  return `${city.city}|${city.country}|${city.province}|${city.lat}|${city.lng}`;
}

export function toHomeCity(city: CityData): HomeCity {
  return {
    name: city.city,
    country: city.country,
    latitude: city.lat,
    longitude: city.lng,
    timeZone: city.timezone,
  };
}

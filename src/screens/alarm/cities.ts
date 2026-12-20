import { cityMapping, type CityData } from 'city-timezones';

import type { HomeCity } from './homeCity';

const POPULAR_LIMIT = 40;
const RESULT_LIMIT = 50;

function hasTimeZone(city: CityData): city is CityData & { timezone: string } {
  return typeof city.timezone === 'string' && city.timezone.trim().length > 0;
}

let popularCities: CityData[] | null = null;

function popular(): CityData[] {
  if (!popularCities) {
    popularCities = cityMapping
      .filter(hasTimeZone)
      .sort((a, b) => b.pop - a.pop)
      .slice(0, POPULAR_LIMIT);
  }
  return popularCities;
}

/** Cities matching every word in `query`, largest first. An empty query returns the largest cities. */
export function searchCities(query: string): CityData[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return popular();

  return cityMapping
    .filter((city) => {
      if (!hasTimeZone(city)) return false;
      const haystack = `${city.city} ${city.city_ascii} ${city.province} ${city.country}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => b.pop - a.pop)
    .slice(0, RESULT_LIMIT);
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

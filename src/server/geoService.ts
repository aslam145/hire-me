import type { GeoSuggestion } from '../types/hireme.ts';

export interface LocationNode {
  country: string;
  states: Record<
    string,
    {
      cities: Record<
        string,
        {
          lat: number;
          lon: number;
          localities: Array<{ name: string; lat: number; lon: number }>;
        }
      >;
    }
  >;
}

export const LOCATION_CATALOG: LocationNode[] = [
  {
    country: 'India',
    states: {
      Telangana: {
        cities: {
          Hyderabad: {
            lat: 17.385,
            lon: 78.4867,
            localities: [
              { name: 'Madhapur', lat: 17.4486, lon: 78.3908 },
              { name: 'HITEC City', lat: 17.4435, lon: 78.3772 },
              { name: 'Gachibowli', lat: 17.4401, lon: 78.3489 },
              { name: 'Kondapur', lat: 17.4622, lon: 78.3568 },
              { name: 'Banjara Hills', lat: 17.4156, lon: 78.4347 },
              { name: 'Secunderabad', lat: 17.4399, lon: 78.4983 },
            ],
          },
          Warangal: {
            lat: 17.9689,
            lon: 79.5941,
            localities: [{ name: 'Hanamkonda', lat: 18.0072, lon: 79.5584 }],
          },
        },
      },
      Karnataka: {
        cities: {
          Bengaluru: {
            lat: 12.9716,
            lon: 77.5946,
            localities: [
              { name: 'Whitefield', lat: 12.9698, lon: 77.75 },
              { name: 'Koramangala', lat: 12.9352, lon: 77.6245 },
              { name: 'Indiranagar', lat: 12.9784, lon: 77.6408 },
              { name: 'Electronic City', lat: 12.8399, lon: 77.677 },
              { name: 'HSR Layout', lat: 12.9121, lon: 77.6446 },
              { name: 'Bellandur', lat: 12.9304, lon: 77.6784 },
            ],
          },
          Mysuru: {
            lat: 12.2958,
            lon: 76.6394,
            localities: [{ name: 'Hebbal Industrial Area', lat: 12.3536, lon: 76.6129 }],
          },
        },
      },
      Maharashtra: {
        cities: {
          Mumbai: {
            lat: 19.076,
            lon: 72.8777,
            localities: [
              { name: 'Bandra Kurla Complex', lat: 19.0653, lon: 72.868 },
              { name: 'Andheri East', lat: 19.1136, lon: 72.8697 },
              { name: 'Lower Parel', lat: 18.9977, lon: 72.8376 },
              { name: 'Powai', lat: 19.1176, lon: 72.906 },
            ],
          },
          Pune: {
            lat: 18.5204,
            lon: 73.8567,
            localities: [
              { name: 'Hinjewadi', lat: 18.5913, lon: 73.7389 },
              { name: 'Kharadi', lat: 18.5538, lon: 73.9477 },
              { name: 'Magarpatta', lat: 18.5158, lon: 73.9272 },
            ],
          },
        },
      },
      'Delhi NCR': {
        cities: {
          'New Delhi': {
            lat: 28.6139,
            lon: 77.209,
            localities: [
              { name: 'Connaught Place', lat: 28.6315, lon: 77.2167 },
              { name: 'Nehru Place', lat: 28.5494, lon: 77.2519 },
            ],
          },
          Gurugram: {
            lat: 28.4595,
            lon: 77.0266,
            localities: [
              { name: 'DLF Cyber City', lat: 28.495, lon: 77.0895 },
              { name: 'Udyog Vihar', lat: 28.5015, lon: 77.0827 },
            ],
          },
          Noida: {
            lat: 28.5355,
            lon: 77.391,
            localities: [
              { name: 'Sector 62', lat: 28.6279, lon: 77.3649 },
              { name: 'Sector 18', lat: 28.5708, lon: 77.326 },
            ],
          },
        },
      },
      'Tamil Nadu': {
        cities: {
          Chennai: {
            lat: 13.0827,
            lon: 80.2707,
            localities: [
              { name: 'OMR / Taramani', lat: 12.9815, lon: 80.2431 },
              { name: 'Guindy', lat: 13.0067, lon: 80.2206 },
            ],
          },
        },
      },
    },
  },
  {
    country: 'United States',
    states: {
      California: {
        cities: {
          'San Francisco': {
            lat: 37.7749,
            lon: -122.4194,
            localities: [
              { name: 'SoMa', lat: 37.7785, lon: -122.4056 },
              { name: 'Financial District', lat: 37.7946, lon: -122.3999 },
            ],
          },
          'Mountain View': {
            lat: 37.3861,
            lon: -122.0839,
            localities: [{ name: 'North Bayshore', lat: 37.418, lon: -122.082 }],
          },
          'Los Angeles': {
            lat: 34.0522,
            lon: -118.2437,
            localities: [{ name: 'Santa Monica', lat: 34.0195, lon: -118.4912 }],
          },
        },
      },
      'New York': {
        cities: {
          'New York': {
            lat: 40.7128,
            lon: -74.006,
            localities: [
              { name: 'Manhattan', lat: 40.7831, lon: -73.9712 },
              { name: 'Brooklyn', lat: 40.6782, lon: -73.9442 },
            ],
          },
        },
      },
      Washington: {
        cities: {
          Seattle: {
            lat: 47.6062,
            lon: -122.3321,
            localities: [{ name: 'South Lake Union', lat: 47.6256, lon: -122.3344 }],
          },
        },
      },
      Texas: {
        cities: {
          Austin: {
            lat: 30.2672,
            lon: -97.7431,
            localities: [{ name: 'Downtown Austin', lat: 30.2672, lon: -97.7431 }],
          },
        },
      },
    },
  },
  {
    country: 'United Kingdom',
    states: {
      England: {
        cities: {
          London: {
            lat: 51.5072,
            lon: -0.1276,
            localities: [
              { name: 'Canary Wharf', lat: 51.5054, lon: -0.0235 },
              { name: 'Shoreditch', lat: 51.5229, lon: -0.0777 },
            ],
          },
          Manchester: {
            lat: 53.4808,
            lon: -2.2426,
            localities: [{ name: 'Spinningfields', lat: 53.4799, lon: -2.2537 }],
          },
        },
      },
    },
  },
  {
    country: 'Germany',
    states: {
      Berlin: {
        cities: {
          Berlin: {
            lat: 52.52,
            lon: 13.405,
            localities: [{ name: 'Mitte', lat: 52.52, lon: 13.405 }],
          },
        },
      },
      Bavaria: {
        cities: {
          Munich: {
            lat: 48.1351,
            lon: 11.582,
            localities: [{ name: 'Maxvorstadt', lat: 48.1496, lon: 11.5673 }],
          },
        },
      },
    },
  },
  {
    country: 'Singapore',
    states: {
      Singapore: {
        cities: {
          Singapore: {
            lat: 1.3521,
            lon: 103.8198,
            localities: [
              { name: 'Marina Bay', lat: 1.2834, lon: 103.8607 },
              { name: 'one-north', lat: 1.2996, lon: 103.7875 },
            ],
          },
        },
      },
    },
  },
  {
    country: 'Canada',
    states: {
      Ontario: {
        cities: {
          Toronto: {
            lat: 43.6532,
            lon: -79.3832,
            localities: [{ name: 'Financial District', lat: 43.6487, lon: -79.3817 }],
          },
        },
      },
      'British Columbia': {
        cities: {
          Vancouver: {
            lat: 49.2827,
            lon: -123.1207,
            localities: [{ name: 'Downtown Vancouver', lat: 49.2827, lon: -123.1207 }],
          },
        },
      },
    },
  },
  {
    country: 'Australia',
    states: {
      'New South Wales': {
        cities: {
          Sydney: {
            lat: -33.8688,
            lon: 151.2093,
            localities: [{ name: 'Sydney CBD', lat: -33.8688, lon: 151.2093 }],
          },
        },
      },
    },
  },
];

interface CityIndexEntry {
  country: string;
  state: string;
  city: string;
  lat: number;
  lon: number;
  aliases: string[];
}

const CITY_INDEX: CityIndexEntry[] = [
  { country: 'India', state: 'Telangana', city: 'Hyderabad', lat: 17.385, lon: 78.4867, aliases: ['hyderabad', 'madhapur', 'hitec city', 'gachibowli'] },
  { country: 'India', state: 'Karnataka', city: 'Bengaluru', lat: 12.9716, lon: 77.5946, aliases: ['bengaluru', 'bangalore', 'whitefield', 'koramangala'] },
  { country: 'India', state: 'Maharashtra', city: 'Mumbai', lat: 19.076, lon: 72.8777, aliases: ['mumbai', 'bombay', 'bkc', 'andheri'] },
  { country: 'India', state: 'Maharashtra', city: 'Pune', lat: 18.5204, lon: 73.8567, aliases: ['pune', 'hinjewadi', 'kharadi'] },
  { country: 'India', state: 'Delhi NCR', city: 'New Delhi', lat: 28.6139, lon: 77.209, aliases: ['new delhi', 'delhi'] },
  { country: 'India', state: 'Delhi NCR', city: 'Gurugram', lat: 28.4595, lon: 77.0266, aliases: ['gurugram', 'gurgaon'] },
  { country: 'India', state: 'Delhi NCR', city: 'Noida', lat: 28.5355, lon: 77.391, aliases: ['noida'] },
  { country: 'India', state: 'Tamil Nadu', city: 'Chennai', lat: 13.0827, lon: 80.2707, aliases: ['chennai', 'madras'] },
  { country: 'United States', state: 'California', city: 'San Francisco', lat: 37.7749, lon: -122.4194, aliases: ['san francisco', 'sf', 'bay area'] },
  { country: 'United States', state: 'California', city: 'Mountain View', lat: 37.3861, lon: -122.0839, aliases: ['mountain view', 'palo alto', 'sunnyvale', 'santa clara', 'san jose'] },
  { country: 'United States', state: 'California', city: 'Los Angeles', lat: 34.0522, lon: -118.2437, aliases: ['los angeles', 'la', 'santa monica'] },
  { country: 'United States', state: 'New York', city: 'New York', lat: 40.7128, lon: -74.006, aliases: ['new york', 'nyc', 'manhattan', 'brooklyn'] },
  { country: 'United States', state: 'Washington', city: 'Seattle', lat: 47.6062, lon: -122.3321, aliases: ['seattle', 'bellevue'] },
  { country: 'United States', state: 'Texas', city: 'Austin', lat: 30.2672, lon: -97.7431, aliases: ['austin', 'dallas', 'houston'] },
  { country: 'United States', state: 'Illinois', city: 'Chicago', lat: 41.8781, lon: -87.6298, aliases: ['chicago'] },
  { country: 'United States', state: 'Massachusetts', city: 'Boston', lat: 42.3601, lon: -71.0589, aliases: ['boston', 'cambridge'] },
  { country: 'United Kingdom', state: 'England', city: 'London', lat: 51.5072, lon: -0.1276, aliases: ['london', 'uk', 'united kingdom'] },
  { country: 'United Kingdom', state: 'England', city: 'Manchester', lat: 53.4808, lon: -2.2426, aliases: ['manchester'] },
  { country: 'Germany', state: 'Berlin', city: 'Berlin', lat: 52.52, lon: 13.405, aliases: ['berlin'] },
  { country: 'Germany', state: 'Bavaria', city: 'Munich', lat: 48.1351, lon: 11.582, aliases: ['munich', 'münchen'] },
  { country: 'Singapore', state: 'Singapore', city: 'Singapore', lat: 1.3521, lon: 103.8198, aliases: ['singapore'] },
  { country: 'Canada', state: 'Ontario', city: 'Toronto', lat: 43.6532, lon: -79.3832, aliases: ['toronto', 'ottawa', 'waterloo'] },
  { country: 'Canada', state: 'British Columbia', city: 'Vancouver', lat: 49.2827, lon: -123.1207, aliases: ['vancouver'] },
  { country: 'Australia', state: 'New South Wales', city: 'Sydney', lat: -33.8688, lon: 151.2093, aliases: ['sydney', 'melbourne'] },
  { country: 'Japan', state: 'Tokyo', city: 'Tokyo', lat: 35.6762, lon: 139.6503, aliases: ['tokyo', 'japan'] },
  { country: 'Ireland', state: 'Leinster', city: 'Dublin', lat: 53.3498, lon: -6.2603, aliases: ['dublin', 'ireland'] },
  { country: 'Netherlands', state: 'North Holland', city: 'Amsterdam', lat: 52.3676, lon: 4.9041, aliases: ['amsterdam', 'netherlands'] },
  { country: 'France', state: 'Île-de-France', city: 'Paris', lat: 48.8566, lon: 2.3522, aliases: ['paris', 'france'] },
  { country: 'Portugal', state: 'Lisbon', city: 'Lisbon', lat: 38.7223, lon: -9.1393, aliases: ['lisbon', 'portugal'] },
];

export function parseJobLocation(rawLocation: string): {
  country: string;
  state: string;
  city: string;
  locality: string;
  latitude: number | null;
  longitude: number | null;
} {
  const lower = (rawLocation || '').toLowerCase();

  for (const entry of CITY_INDEX) {
    if (entry.aliases.some((a) => new RegExp(`(^|[^a-z])${a}([^a-z]|$)`, 'i').test(lower))) {
      let locality = '';
      if (entry.city === 'Hyderabad') {
        if (lower.includes('madhapur')) locality = 'Madhapur';
        else if (lower.includes('hitec')) locality = 'HITEC City';
        else if (lower.includes('gachibowli')) locality = 'Gachibowli';
      } else if (entry.city === 'Bengaluru') {
        if (lower.includes('whitefield')) locality = 'Whitefield';
        else if (lower.includes('koramangala')) locality = 'Koramangala';
      }
      return {
        country: entry.country,
        state: entry.state,
        city: entry.city,
        locality,
        latitude: entry.lat,
        longitude: entry.lon,
      };
    }
  }

  if (/\bindia\b/i.test(lower)) {
    return { country: 'India', state: '', city: '', locality: '', latitude: 20.5937, longitude: 78.9629 };
  }
  if (/\busa\b|\bunited states\b|\bu\.s\.?\b|\bremote - us\b|\bus only\b/i.test(lower)) {
    return { country: 'United States', state: '', city: '', locality: '', latitude: 37.0902, longitude: -95.7129 };
  }
  if (/\bgermany\b|\bdeutschland\b/i.test(lower)) {
    return { country: 'Germany', state: '', city: '', locality: '', latitude: 51.1657, longitude: 10.4515 };
  }
  if (/\bcanada\b/i.test(lower)) {
    return { country: 'Canada', state: '', city: '', locality: '', latitude: 56.1304, longitude: -106.3468 };
  }
  if (/\bunited kingdom\b|\buk\b|\bengland\b/i.test(lower)) {
    return { country: 'United Kingdom', state: '', city: '', locality: '', latitude: 55.3781, longitude: -3.436 };
  }
  if (/\baustralia\b/i.test(lower)) {
    return { country: 'Australia', state: '', city: '', locality: '', latitude: -25.2744, longitude: 133.7751 };
  }
  if (/\beurope\b|\bemea\b|\beu\b/i.test(lower)) {
    return { country: 'Europe', state: '', city: '', locality: '', latitude: 50.1109, longitude: 8.6821 };
  }

  return {
    country: 'Worldwide',
    state: '',
    city: '',
    locality: '',
    latitude: null,
    longitude: null,
  };
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

const geoCache = new Map<string, GeoSuggestion[]>();

export async function searchGeocode(query: string): Promise<GeoSuggestion[]> {
  const clean = query.trim();
  if (!clean) return [];
  const cacheKey = clean.toLowerCase();
  if (geoCache.has(cacheKey)) {
    return geoCache.get(cacheKey)!;
  }

  // First search local catalog for instant matches
  const localMatches: GeoSuggestion[] = [];
  for (const node of LOCATION_CATALOG) {
    for (const [stateName, stateObj] of Object.entries(node.states)) {
      for (const [cityName, cityObj] of Object.entries(stateObj.cities)) {
        if (
          cityName.toLowerCase().includes(cacheKey) ||
          stateName.toLowerCase().includes(cacheKey) ||
          node.country.toLowerCase().includes(cacheKey)
        ) {
          localMatches.push({
            label: `${cityName}, ${stateName}, ${node.country}`,
            country: node.country,
            state: stateName,
            city: cityName,
            locality: '',
            lat: cityObj.lat,
            lon: cityObj.lon,
          });
        }
        for (const loc of cityObj.localities) {
          if (loc.name.toLowerCase().includes(cacheKey)) {
            localMatches.push({
              label: `${loc.name}, ${cityName}, ${stateName}, ${node.country}`,
              country: node.country,
              state: stateName,
              city: cityName,
              locality: loc.name,
              lat: loc.lat,
              lon: loc.lon,
            });
          }
        }
      }
    }
  }

  if (localMatches.length > 0) {
    const sliced = localMatches.slice(0, 6);
    geoCache.set(cacheKey, sliced);
    return sliced;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      clean
    )}&format=json&addressdetails=1&limit=5`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json', 'User-Agent': 'HireMe-AI-2.0/1.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as Array<Record<string, unknown>>;
    const results: GeoSuggestion[] = data.map((item) => {
      const addr = (item.address || {}) as Record<string, string>;
      return {
        label: String(item.display_name || clean),
        country: addr.country || '',
        state: addr.state || addr.region || '',
        city: addr.city || addr.town || addr.village || addr.state_district || '',
        locality: addr.suburb || addr.neighbourhood || addr.quarter || '',
        lat: Number(item.lat),
        lon: Number(item.lon),
      };
    });
    geoCache.set(cacheKey, results);
    return results;
  } catch {
    return [];
  }
}

export async function reverseGeocode(lat: number, lon: number): Promise<GeoSuggestion | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json', 'User-Agent': 'HireMe-AI-2.0/1.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const item = (await res.json()) as Record<string, unknown>;
    const addr = (item.address || {}) as Record<string, string>;
    return {
      label: String(item.display_name || `${lat.toFixed(3)}, ${lon.toFixed(3)}`),
      country: addr.country || '',
      state: addr.state || addr.region || '',
      city: addr.city || addr.town || addr.village || addr.state_district || '',
      locality: addr.suburb || addr.neighbourhood || addr.quarter || '',
      lat,
      lon,
    };
  } catch {
    return null;
  }
}

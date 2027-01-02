/**
 * Cuaca Open-Meteo — opt-in, tanpa API key, tanpa akun.
 *
 * - Tidak ada permintaan jaringan sama sekali sebelum pengguna menyalakan
 *   cuaca dan memilih kota sendiri di Pengaturan (tanpa GPS/izin lokasi).
 * - Hasil terakhir disimpan sebagai cache lokal; saat offline cache tetap
 *   tampil dengan label waktu pembaruan terakhir, bukan dianggap segar.
 * - Data Open-Meteo berlisensi CC BY 4.0: atribusi wajib tampil di kartu
 *   cuaca dan di Pengaturan.
 */

export interface WeatherPlace {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface WeatherDay {
  date: string; // YYYY-MM-DD (zona waktu kota)
  code: number;
  tempMax: number;
  tempMin: number;
  precipProbMax: number | null;
}

export interface WeatherData {
  currentTemp: number;
  apparentTemp: number | null;
  humidity: number | null;
  windKmh: number | null;
  code: number;
  isDay: boolean;
  /** Waktu model Open-Meteo (ISO lokal kota). */
  observedAt: string;
  daily: WeatherDay[];
}

export interface WeatherCache {
  placeKey: string;
  fetchedAt: string; // ISO
  data: WeatherData;
}

export const WEATHER_CACHE_KEY = 'tanggalan_weather_cache_v1';
export const WEATHER_FRESH_MS = 60 * 60 * 1000;
export const OPEN_METEO_ATTRIBUTION = 'Data cuaca Open-Meteo.com (CC BY 4.0)';
export const OPEN_METEO_URL = 'https://open-meteo.com/';

export function placeKey(place: WeatherPlace): string {
  return `${place.latitude.toFixed(3)},${place.longitude.toFixed(3)}`;
}

export function placeLabel(place: WeatherPlace): string {
  return [place.name, place.admin1, place.country].filter(Boolean).join(', ');
}

export function buildGeocodingUrl(query: string, lang: string): string {
  const params = new URLSearchParams({
    name: query.trim(),
    count: '6',
    language: lang === 'en' ? 'en' : 'id',
    format: 'json',
  });
  return `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`;
}

export function buildForecastUrl(place: WeatherPlace): string {
  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: place.timezone || 'auto',
    forecast_days: '7',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export function parseGeocodingResults(input: unknown): WeatherPlace[] {
  if (!isRecord(input) || !Array.isArray(input.results)) return [];
  const places: WeatherPlace[] = [];
  for (const raw of input.results) {
    if (!isRecord(raw)) continue;
    const latitude = num(raw.latitude);
    const longitude = num(raw.longitude);
    if (typeof raw.name !== 'string' || !raw.name || latitude === null || longitude === null) {
      continue;
    }
    places.push({
      name: raw.name,
      admin1: typeof raw.admin1 === 'string' ? raw.admin1 : undefined,
      country: typeof raw.country === 'string' ? raw.country : undefined,
      latitude,
      longitude,
      timezone: typeof raw.timezone === 'string' ? raw.timezone : undefined,
    });
  }
  return places;
}

export function parseForecast(input: unknown): WeatherData | null {
  if (!isRecord(input) || !isRecord(input.current)) return null;
  const currentTemp = num(input.current.temperature_2m);
  const code = num(input.current.weather_code);
  if (currentTemp === null || code === null) return null;

  const daily: WeatherDay[] = [];
  if (isRecord(input.daily) && Array.isArray(input.daily.time)) {
    const times = input.daily.time;
    const codes = Array.isArray(input.daily.weather_code) ? input.daily.weather_code : [];
    const maxs = Array.isArray(input.daily.temperature_2m_max)
      ? input.daily.temperature_2m_max
      : [];
    const mins = Array.isArray(input.daily.temperature_2m_min)
      ? input.daily.temperature_2m_min
      : [];
    const probs = Array.isArray(input.daily.precipitation_probability_max)
      ? input.daily.precipitation_probability_max
      : [];
    times.forEach((time, i) => {
      const dayCode = num(codes[i]);
      const tempMax = num(maxs[i]);
      const tempMin = num(mins[i]);
      if (typeof time !== 'string' || dayCode === null || tempMax === null || tempMin === null) {
        return;
      }
      daily.push({
        date: time,
        code: dayCode,
        tempMax,
        tempMin,
        precipProbMax: num(probs[i]),
      });
    });
  }

  return {
    currentTemp,
    apparentTemp: num(input.current.apparent_temperature),
    humidity: num(input.current.relative_humidity_2m),
    windKmh: num(input.current.wind_speed_10m),
    code,
    isDay: input.current.is_day !== 0,
    observedAt: typeof input.current.time === 'string' ? input.current.time : '',
    daily,
  };
}

/** Label kondisi WMO dalam Bahasa Indonesia (+ Inggris untuk lang en). */
export function weatherCodeLabel(code: number, lang: string): string {
  const id: Record<number, string> = {
    0: 'Cerah',
    1: 'Sebagian cerah',
    2: 'Berawan sebagian',
    3: 'Mendung',
    45: 'Berkabut',
    48: 'Kabut beku',
    51: 'Gerimis ringan',
    53: 'Gerimis',
    55: 'Gerimis lebat',
    56: 'Gerimis beku ringan',
    57: 'Gerimis beku lebat',
    61: 'Hujan ringan',
    63: 'Hujan',
    65: 'Hujan lebat',
    66: 'Hujan beku ringan',
    67: 'Hujan beku lebat',
    71: 'Salju ringan',
    73: 'Salju',
    75: 'Salju lebat',
    77: 'Butiran salju',
    80: 'Hujan lokal ringan',
    81: 'Hujan lokal',
    82: 'Hujan lokal lebat',
    85: 'Salju lokal ringan',
    86: 'Salju lokal lebat',
    95: 'Badai petir',
    96: 'Badai petir + hujan es ringan',
    99: 'Badai petir + hujan es lebat',
  };
  const en: Record<number, string> = {
    0: 'Clear',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Rime fog',
    51: 'Light drizzle',
    53: 'Drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Dense freezing drizzle',
    61: 'Light rain',
    63: 'Rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Light snow',
    73: 'Snow',
    75: 'Heavy snow',
    77: 'Snow grains',
    80: 'Light showers',
    81: 'Showers',
    82: 'Violent showers',
    85: 'Light snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm + light hail',
    99: 'Thunderstorm + heavy hail',
  };
  return (lang === 'en' ? en : id)[code] ?? (lang === 'en' ? 'Unknown' : 'Tidak diketahui');
}

export type WeatherIconKind = 'sun' | 'moon' | 'cloud-sun' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

export function weatherIconKind(code: number, isDay: boolean): WeatherIconKind {
  if (code === 0 || code === 1) return isDay ? 'sun' : 'moon';
  if (code === 2) return 'cloud-sun';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return 'rain';
}

export function loadWeatherCache(place: WeatherPlace): WeatherCache | null {
  try {
    const raw = window.localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherCache;
    if (parsed.placeKey !== placeKey(place) || !parsed.data || !parsed.fetchedAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveWeatherCache(cache: WeatherCache): void {
  try {
    window.localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Cache gagal ditulis tidak boleh mengganggu tampilan cuaca.
  }
}

export function clearWeatherCache(): void {
  try {
    window.localStorage.removeItem(WEATHER_CACHE_KEY);
  } catch {
    // Abaikan.
  }
}

export function isCacheFresh(cache: WeatherCache | null, now: Date = new Date()): boolean {
  if (!cache) return false;
  const age = now.getTime() - new Date(cache.fetchedAt).getTime();
  return age >= 0 && age < WEATHER_FRESH_MS;
}

async function fetchJson(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as unknown;
  } finally {
    window.clearTimeout(id);
  }
}

export async function searchWeatherPlaces(query: string, lang: string): Promise<WeatherPlace[]> {
  return parseGeocodingResults(await fetchJson(buildGeocodingUrl(query, lang)));
}

export async function fetchWeather(place: WeatherPlace): Promise<WeatherCache> {
  const data = parseForecast(await fetchJson(buildForecastUrl(place)));
  if (!data) throw new Error('Respons cuaca tidak dikenal');
  const cache: WeatherCache = {
    placeKey: placeKey(place),
    fetchedAt: new Date().toISOString(),
    data,
  };
  saveWeatherCache(cache);
  return cache;
}

export function buildGpsWeatherPlace(latitude: number, longitude: number, lang: string): WeatherPlace {
  return {
    name: lang === 'en' ? 'Local weather' : 'Cuaca sekitar',
    latitude: Number(latitude.toFixed(3)),
    longitude: Number(longitude.toFixed(3)),
    timezone: 'auto',
  };
}

/**
 * TGL-046: Friendly one-shot device geolocation lookup for automatic local weather.
 * Returns null cleanly if denied, unavailable, or timed out (never throws).
 */
export function resolveGpsWeatherPlace(lang: string, timeoutMs = 9000): Promise<WeatherPlace | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (place: WeatherPlace | null) => {
      if (!settled) {
        settled = true;
        resolve(place);
      }
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs + 500);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        window.clearTimeout(timer);
        finish(buildGpsWeatherPlace(pos.coords.latitude, pos.coords.longitude, lang));
      },
      () => {
        window.clearTimeout(timer);
        finish(null);
      },
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 30 * 60 * 1000 }
    );
  });
}


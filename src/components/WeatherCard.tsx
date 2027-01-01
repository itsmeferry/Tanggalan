import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  RefreshCw,
  Sun,
  Wind,
} from 'lucide-react';
import {
  OPEN_METEO_ATTRIBUTION,
  OPEN_METEO_URL,
  fetchWeather,
  isCacheFresh,
  loadWeatherCache,
  placeLabel,
  weatherCodeLabel,
  weatherIconKind,
  type WeatherCache,
  type WeatherPlace,
} from '../lib/weather';
import type { LangCode } from '../data/i18n';

const ICONS = {
  sun: Sun,
  moon: Moon,
  'cloud-sun': CloudSun,
  cloud: Cloud,
  fog: CloudFog,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
} as const;

function fmtTemp(v: number): string {
  return `${Math.round(v)}°`;
}

function fmtFetchedAt(iso: string, lang: LangCode): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(lang === 'en' ? 'en-GB' : 'id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtDay(dateKey: string, lang: LangCode, index: number): string {
  if (index === 0) return lang === 'en' ? 'Today' : 'Hari ini';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  return dt.toLocaleDateString(lang === 'en' ? 'en-GB' : 'id-ID', { weekday: 'short' });
}

interface WeatherCardProps {
  place: WeatherPlace;
  lang: LangCode;
  isOnline: boolean;
  selectedDateKey: string;
}

/**
 * Kartu cuaca opt-in di bawah agenda. Cache tampil duluan (offline tetap
 * terbaca + label waktu), penyegaran hanya bila cache > 1 jam & online,
 * atau tombol segarkan ditekan pengguna.
 */
export const WeatherCard: React.FC<WeatherCardProps> = ({
  place,
  lang,
  isOnline,
  selectedDateKey,
}) => {
  const [cache, setCache] = useState<WeatherCache | null>(() => loadWeatherCache(place));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const placeRef = useRef(place);
  placeRef.current = place;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const next = await fetchWeather(placeRef.current);
      setCache(next);
    } catch {
      setError(
        lang === 'en'
          ? 'Could not refresh. Showing the last saved forecast.'
          : 'Gagal menyegarkan. Menampilkan prakiraan terakhir yang tersimpan.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    const cached = loadWeatherCache(place);
    setCache(cached);
    setError('');
    if (isOnline && !isCacheFresh(cached)) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place.latitude, place.longitude, isOnline]);

  const data = cache?.data ?? null;
  const Icon = data ? ICONS[weatherIconKind(data.code, data.isDay)] : CloudSun;
  const selectedDay = data?.daily.find((d) => d.date === selectedDateKey) ?? null;
  const stale = cache !== null && !isCacheFresh(cache);

  return (
    <section className="t-ext-section" aria-label={lang === 'en' ? 'Weather' : 'Cuaca'}>
      <div className="t-ext-section-head">
        <h2 className="t-ext-section-title">{lang === 'en' ? 'Weather' : 'Cuaca'}</h2>
        <span className="t-ext-section-meta">
          <MapPin size={12} aria-hidden="true" /> {placeLabel(place)}
        </span>
      </div>
      <div className="t-weather-card">
        {data ? (
          <>
            <div className="t-weather-main">
              <span className="t-weather-icon" aria-hidden="true">
                <Icon size={34} strokeWidth={1.8} />
              </span>
              <div className="t-weather-now">
                <b>{fmtTemp(data.currentTemp)}C</b>
                <span>{weatherCodeLabel(data.code, lang)}</span>
                <small>
                  {data.apparentTemp !== null &&
                    `${lang === 'en' ? 'Feels' : 'Terasa'} ${fmtTemp(data.apparentTemp)} · `}
                  {data.humidity !== null && (
                    <>
                      <Droplets size={11} aria-hidden="true" /> {Math.round(data.humidity)}%{' '}
                    </>
                  )}
                  {data.windKmh !== null && (
                    <>
                      <Wind size={11} aria-hidden="true" /> {Math.round(data.windKmh)} km/j
                    </>
                  )}
                </small>
              </div>
              <button
                type="button"
                className="t-weather-refresh"
                aria-label={lang === 'en' ? 'Refresh weather' : 'Segarkan cuaca'}
                disabled={loading || !isOnline}
                onClick={() => void refresh()}
              >
                <RefreshCw size={16} aria-hidden="true" className={loading ? 'is-spinning' : ''} />
              </button>
            </div>

            {selectedDay && (
              <p className="t-weather-selected">
                {lang === 'en' ? 'Selected day' : 'Hari terpilih'}: {weatherCodeLabel(selectedDay.code, lang)}{' '}
                {fmtTemp(selectedDay.tempMin)}–{fmtTemp(selectedDay.tempMax)}
                {selectedDay.precipProbMax !== null &&
                  ` · ${lang === 'en' ? 'rain chance' : 'peluang hujan'} ${Math.round(selectedDay.precipProbMax)}%`}
              </p>
            )}

            <div className="t-weather-days" role="list" aria-label={lang === 'en' ? '7-day forecast' : 'Prakiraan 7 hari'}>
              {data.daily.map((day, i) => {
                const DayIcon = ICONS[weatherIconKind(day.code, true)];
                return (
                  <div
                    key={day.date}
                    role="listitem"
                    className={`t-weather-day${day.date === selectedDateKey ? ' is-selected' : ''}`}
                    title={`${day.date} · ${weatherCodeLabel(day.code, lang)}`}
                  >
                    <span>{fmtDay(day.date, lang, i)}</span>
                    <DayIcon size={18} aria-hidden="true" />
                    <b>
                      {fmtTemp(day.tempMax)}
                      <small>{fmtTemp(day.tempMin)}</small>
                    </b>
                    {day.precipProbMax !== null && <small>{Math.round(day.precipProbMax)}%</small>}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <p className="t-weather-empty">
            {loading
              ? lang === 'en'
                ? 'Loading weather…'
                : 'Memuat cuaca…'
              : isOnline
                ? lang === 'en'
                  ? 'No weather saved yet. Tap refresh to load it.'
                  : 'Belum ada cuaca tersimpan. Ketuk segarkan untuk memuat.'
                : lang === 'en'
                  ? 'Offline and no saved weather yet.'
                  : 'Offline dan belum ada cuaca tersimpan.'}
            {!loading && isOnline && (
              <button type="button" className="t-set-action" onClick={() => void refresh()}>
                {lang === 'en' ? 'Load weather' : 'Muat cuaca'}
              </button>
            )}
          </p>
        )}

        {(error || stale || !isOnline) && data && (
          <p className="t-weather-note" role="status">
            {error ||
              (!isOnline
                ? lang === 'en'
                  ? 'Offline — showing saved forecast.'
                  : 'Offline — menampilkan prakiraan tersimpan.'
                : lang === 'en'
                  ? 'Saved forecast may be outdated.'
                  : 'Prakiraan tersimpan mungkin sudah lama.')}
          </p>
        )}
        <p className="t-weather-attrib">
          {cache && (
            <>
              {lang === 'en' ? 'Updated' : 'Diperbarui'} {fmtFetchedAt(cache.fetchedAt, lang)} ·{' '}
            </>
          )}
          <a href={OPEN_METEO_URL} target="_blank" rel="noreferrer">
            {OPEN_METEO_ATTRIBUTION}
          </a>
        </p>
      </div>
    </section>
  );
};

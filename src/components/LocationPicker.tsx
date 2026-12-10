import { useMemo, useState } from 'react';

interface LocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number | null, lng: number | null) => void;
}

const TILE_SIZE = 256;

/**
 * Lightweight slippy-map picker (OpenStreetMap raster tiles, no API key).
 * Users tap the map to drop the pin; arrow keys move it for accessibility.
 */
export function LocationPicker({ latitude, longitude, onChange }: LocationPickerProps) {
  // map state: center lat/lng and zoom, kept internal; pin lives in props
  const [zoom, setZoom] = useState(13);
  const [center, setCenter] = useState<{ lat: number; lng: number }>(() => ({
    lat: latitude ?? 40.7484,
    lng: longitude ?? -73.9857,
  }));
  const [geocodeNote, setGeocodeNote] = useState('');

  const size = 320;

  const tiles = useMemo(() => {
    const n = Math.pow(2, zoom);
    const cx = lngToX(center.lng, n);
    const cy = latToY(center.lat, n);
    const count = Math.ceil(size / TILE_SIZE) + 1;
    const startX = Math.floor(cx - size / 2 / TILE_SIZE);
    const startY = Math.floor(cy - size / 2 / TILE_SIZE);
    const list: { key: string; url: string; left: number; top: number }[] = [];
    for (let dx = 0; dx <= count; dx++) {
      for (let dy = 0; dy <= count; dy++) {
        const tx = startX + dx;
        const ty = startY + dy;
        if (ty < 0 || ty >= n) continue;
        const wrappedX = ((tx % n) + n) % n;
        list.push({
          key: `${zoom}/${tx}/${ty}`,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
          left: tx * TILE_SIZE - (cx - size / 2),
          top: ty * TILE_SIZE - (cy - size / 2),
        });
      }
    }
    return list;
  }, [center, zoom]);

  function pinPosition(): { left: number; top: number } | null {
    if (latitude == null || longitude == null) return null;
    const n = Math.pow(2, zoom);
    const cx = lngToX(center.lng, n);
    const cy = latToY(center.lat, n);
    return {
      left: lngToX(longitude, n) - (cx - size / 2),
      top: latToY(latitude, n) - (cy - size / 2),
    };
  }

  function handleMapClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const n = Math.pow(2, zoom);
    const cx = lngToX(center.lng, n);
    const cy = latToY(center.lat, n);
    const lng = xToLng(cx - size / 2 + px, n);
    const lat = yToLat(cy - size / 2 + py, n);
    onChange(round(lat), round(lng));
  }

  function handleZoom(delta: number) {
    setZoom((z) => Math.min(18, Math.max(2, z + delta)));
  }

  function handleKey(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 10 : 2;
    const dLat = { ArrowUp: step, ArrowDown: -step, ArrowLeft: 0, ArrowRight: 0, Enter: 0 }[e.key];
    const dLng = { ArrowUp: 0, ArrowDown: 0, ArrowLeft: -step, ArrowRight: step, Enter: 0 }[e.key];
    if (dLat === undefined || dLng === undefined) return;
    e.preventDefault();
    if (e.key === 'Enter') {
      // Enter drops the pin at the map center
      onChange(round(center.lat), round(center.lng));
      return;
    }
    setCenter((c) => ({ lat: c.lat + dLat / (Math.pow(2, zoom) / 4), lng: c.lng + dLng / (Math.pow(2, zoom) / 4) }));
    if (latitude != null && longitude != null) {
      onChange(
        round(latitude + dLat / (Math.pow(2, zoom) / 4)),
        round(longitude + dLng / (Math.pow(2, zoom) / 4)),
      );
    }
  }

  async function useMyLocation() {
    setGeocodeNote('');
    if (!('geolocation' in navigator)) {
      setGeocodeNote('Geolocation is not available in this browser.');
      return;
    }
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 }),
      );
      const lat = round(pos.coords.latitude);
      const lng = round(pos.coords.longitude);
      setCenter({ lat, lng });
      setZoom(15);
      onChange(lat, lng);
    } catch {
      setGeocodeNote('Could not get your location. Tap the map instead.');
    }
  }

  const pin = pinPosition();

  return (
    <div>
      <div
        className="relative overflow-hidden rounded-2xl border border-rose-200 cursor-crosshair bg-rose-50"
        style={{ width: '100%', height: size }}
        onClick={handleMapClick}
        role="application"
        aria-label="Location picker map. Click to drop the pin."
        tabIndex={0}
        onKeyDown={handleKey}
      >
        {tiles.map((t) => (
          <img
            key={t.key}
            src={t.url}
            alt=""
            draggable={false}
            loading="lazy"
            className="absolute select-none"
            style={{ left: t.left, top: t.top, width: TILE_SIZE, height: TILE_SIZE }}
          />
        ))}
        {pin && (
          <div
            className="absolute z-10 -translate-x-1/2 -translate-y-full"
            style={{ left: pin.left, top: pin.top }}
            aria-hidden
          >
            <svg width="28" height="36" viewBox="0 0 28 36">
              <path
                d="M14 0C6.3 0 0 6.3 0 14c0 10.5 14 22 14 22s14-11.5 14-22C28 6.3 21.7 0 14 0z"
                fill="#e11d48"
                stroke="#fff"
                strokeWidth="2"
              />
              <circle cx="14" cy="14" r="5" fill="#fff" />
            </svg>
          </div>
        )}
        <div className="absolute top-2 right-2 z-10 flex flex-col gap-1">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); handleZoom(1); }}
            className="w-9 h-9 rounded-lg bg-white/95 shadow text-rose-900 font-bold hover:bg-white"
            aria-label="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); handleZoom(-1); }}
            className="w-9 h-9 rounded-lg bg-white/95 shadow text-rose-900 font-bold hover:bg-white"
            aria-label="Zoom out"
          >
            −
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <button
          type="button"
          onClick={useMyLocation}
          className="rounded-full border border-rose-200 bg-white px-3 py-1 font-medium text-rose-700 hover:bg-rose-50 transition-colors"
        >
          Use my location
        </button>
        {latitude != null && longitude != null ? (
          <button
            type="button"
            onClick={() => onChange(null, null)}
            className="text-rose-400 hover:text-rose-600 underline"
          >
            Remove pin
          </button>
        ) : (
          <span className="text-rose-400">Tap the map to place the pin (optional)</span>
        )}
        {latitude != null && longitude != null && (
          <span className="text-rose-500 tabular-nums">
            {latitude.toFixed(4)}, {longitude.toFixed(4)}
          </span>
        )}
      </div>
      {geocodeNote && <p className="mt-1 text-xs text-amber-600">{geocodeNote}</p>}
    </div>
  );
}

function round(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}

function lngToX(lng: number, n: number): number {
  return ((lng + 180) / 360) * n * TILE_SIZE;
}

function latToY(lat: number, n: number): number {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * TILE_SIZE;
}

function xToLng(x: number, n: number): number {
  return (x / (n * TILE_SIZE)) * 360 - 180;
}

function yToLat(y: number, n: number): number {
  const t = 0.5 - y / (n * TILE_SIZE);
  return (Math.atan(Math.sinh(2 * Math.PI * t)) * 180) / Math.PI;
}

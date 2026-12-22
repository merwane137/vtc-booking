'use client';

import { useState, useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';

export type SelectedAddress = {
  label: string;
  lat: number;
  lon: number;
};

type AddressInputProps = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (val: string) => void;
  onSelect: (addr: SelectedAddress) => void;
  iconColor?: string;
};

type PhotonFeature = {
  geometry: {
    coordinates: [number, number];
  };
  properties: {
    name?: string;
    housenumber?: string;
    street?: string;
    postcode?: string;
    city?: string;
  };
};

type BanFeature = {
  geometry: {
    coordinates: [number, number];
  };
  properties: {
    label: string;
  };
};

function formatPhotonLabel(p: PhotonFeature['properties']): string {
  const streetPart = [p.housenumber, p.street].filter(Boolean).join(' ');
  const mainPart =
    p.name && streetPart && !p.name.toLowerCase().includes(streetPart.toLowerCase())
      ? `${p.name}, ${streetPart}`
      : p.name || streetPart;
  const cityPart = [p.postcode, p.city].filter(Boolean).join(' ');
  return [mainPart, cityPart].filter(Boolean).join(', ');
}

export default function AddressInput({
  label,
  placeholder,
  value,
  onChange,
  onSelect,
  iconColor = 'text-amber-400',
}: AddressInputProps) {
  const [suggestions, setSuggestions] = useState<SelectedAddress[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        // Appel en parallèle : API Adresse (rues/numéros) + Photon (aéroports/gares/POI)
        const [banRes, photonRes] = await Promise.allSettled([
          fetch(
            `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(
              q
            )}&limit=4&lat=43.2965&lon=5.3698`,
            { signal: controller.signal }
          ).then((r) => r.json()),
          fetch(
            `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=4`,
            { signal: controller.signal }
          ).then((r) => r.json()),
        ]);

        const combined: SelectedAddress[] = [];
        const seen = new Set<string>();

        const addUnique = (item: SelectedAddress) => {
          const key = item.label.toLowerCase();
          if (!item.label || seen.has(key)) return;
          seen.add(key);
          combined.push(item);
        };

        // 1. Résultats Photon (prioritaires si l'utilisateur tape un lieu comme "Aéroport")
        if (photonRes.status === 'fulfilled' && photonRes.value?.features) {
          for (const f of photonRes.value.features as PhotonFeature[]) {
            addUnique({
              label: formatPhotonLabel(f.properties),
              lon: f.geometry.coordinates[0],
              lat: f.geometry.coordinates[1],
            });
          }
        }

        // 2. Résultats API Adresse (rues et numéros exacts en France)
        if (banRes.status === 'fulfilled' && banRes.value?.features) {
          for (const f of banRes.value.features as BanFeature[]) {
            addUnique({
              label: f.properties.label,
              lon: f.geometry.coordinates[0],
              lat: f.geometry.coordinates[1],
            });
          }
        }

        setSuggestions(combined.slice(0, 7));
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          console.error('Erreur recherche adresse:', err);
          setSuggestions([]);
        }
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  return (
    <div ref={containerRef} className="relative">
      <label className="flex items-center gap-1 text-xs text-zinc-300 mb-1">
        <MapPin className={`w-3.5 h-3.5 ${iconColor}`} /> {label}
      </label>
      <input
        required
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        autoComplete="off"
        className="w-full rounded-lg bg-zinc-950/80 border border-zinc-700/70 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
      />

      {open && (loading || suggestions.length > 0) && (
        <ul className="absolute z-30 mt-1 w-full rounded-lg bg-zinc-900 border border-zinc-700 shadow-xl max-h-60 overflow-y-auto">
          {loading && suggestions.length === 0 && (
            <li className="px-3 py-2 text-xs text-zinc-400">Recherche...</li>
          )}
          {suggestions.map((item, idx) => (
            <li
              key={`${item.label}-${idx}`}
              onClick={() => {
                onSelect(item);
                setOpen(false);
              }}
              className="px-3 py-2.5 text-sm text-zinc-200 hover:bg-zinc-800 hover:text-amber-400 cursor-pointer border-b border-zinc-800/60 last:border-b-0 flex items-start gap-2"
            >
              <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
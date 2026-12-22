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

// Lieux fréquents VTC Marseille (affichage instantané et exact)
const POPULAR_PLACES: (SelectedAddress & { keywords: string[] })[] = [
  {
    label: 'Aéroport Marseille Provence (MRS), 13700 Marignane',
    lat: 43.4393,
    lon: 5.2214,
    keywords: ['aeroport', 'aéroport', 'mrs', 'marignane', 'provence', 'avion'],
  },
  {
    label: 'Gare de Marseille Saint-Charles, 13001 Marseille',
    lat: 43.3027,
    lon: 5.3806,
    keywords: ['gare', 'saint-charles', 'saint charles', 'st charles', 'train'],
  },
  {
    label: "Gare d'Aix-en-Provence TGV, 13290 Aix-en-Provence",
    lat: 43.4552,
    lon: 5.3175,
    keywords: ['gare', 'aix', 'tgv', 'arbois'],
  },
  {
    label: 'Port de Marseille (Môle Léon Gourret), 13015 Marseille',
    lat: 43.3474,
    lon: 5.3446,
    keywords: ['port', 'croisiere', 'croisière', 'ferry', 'corse', 'gourret'],
  },
  {
    label: 'Orange Vélodrome, 3 Boulevard Michelet, 13008 Marseille',
    lat: 43.2698,
    lon: 5.3959,
    keywords: ['velodrome', 'vélodrome', 'stade', 'om', 'michelet'],
  },
  {
    label: 'Hôpital de la Timone, 264 Rue Saint-Pierre, 13005 Marseille',
    lat: 43.2903,
    lon: 5.4024,
    keywords: ['timone', 'hopital', 'hôpital', 'chu'],
  },
];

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

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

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
    const normQ = normalize(q);

    // 1. Correspondance instantanée avec les lieux fréquents de Marseille
    const localMatches: SelectedAddress[] =
      normQ.length >= 2
        ? POPULAR_PLACES.filter(
            (p) =>
              normalize(p.label).includes(normQ) ||
              p.keywords.some((k) => normalize(k).includes(normQ) || normQ.includes(normalize(k)))
          ).map(({ label: l, lat, lon }) => ({ label: l, lat, lon }))
        : [];

    if (q.length < 3) {
      setSuggestions(localMatches);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        // bbox couvrant largement la région PACA/France (lonMin,latMin,lonMax,latMax)
        const [banRes, photonRes] = await Promise.allSettled([
          fetch(
            `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(
              q
            )}&limit=5&lat=43.2965&lon=5.3698`,
            { signal: controller.signal }
          ).then((r) => r.json()),
          fetch(
            `https://photon.komoot.io/api/?q=${encodeURIComponent(
              q
            )}&lang=fr&limit=5&lat=43.2965&lon=5.3698&bbox=4.2,42.8,7.6,44.5`,
            { signal: controller.signal }
          ).then((r) => r.json()),
        ]);

        const combined: SelectedAddress[] = [];
        const seen = new Set<string>();

        const addUnique = (item: SelectedAddress) => {
          const key = normalize(item.label);
          if (!item.label || seen.has(key)) return;
          seen.add(key);
          combined.push(item);
        };

        // Priorité 1 : lieux fréquents locaux (ex: Aéroport Marseille Provence)
        localMatches.forEach(addUnique);

        // Priorité 2 : API Adresse (rues et numéros exacts)
        if (banRes.status === 'fulfilled' && banRes.value?.features) {
          for (const f of banRes.value.features as BanFeature[]) {
            addUnique({
              label: f.properties.label,
              lon: f.geometry.coordinates[0],
              lat: f.geometry.coordinates[1],
            });
          }
        }

        // Priorité 3 : Photon (POI région PACA)
        if (photonRes.status === 'fulfilled' && photonRes.value?.features) {
          for (const f of photonRes.value.features as PhotonFeature[]) {
            addUnique({
              label: formatPhotonLabel(f.properties),
              lon: f.geometry.coordinates[0],
              lat: f.geometry.coordinates[1],
            });
          }
        }

        setSuggestions(combined.slice(0, 7));
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSuggestions(localMatches);
        }
      } finally {
        setLoading(false);
      }
    }, 200);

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
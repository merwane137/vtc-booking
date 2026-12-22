'use client';

import { useState, useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';

export interface SelectedAddress {
  label: string;
  lat: number;
  lon: number;
}

interface AddressInputProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (address: SelectedAddress) => void;
  iconColor?: string;
}

interface ApiFeature {
  properties: {
    label: string;
  };
  geometry: {
    coordinates: [number, number]; // [lon, lat]
  };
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
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (value.trim().length < 3 || !open) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(value)}&limit=5`
        );
        const data = await res.json();
        const items: SelectedAddress[] = (data.features || []).map((f: ApiFeature) => ({
          label: f.properties.label,
          lon: f.geometry.coordinates[0],
          lat: f.geometry.coordinates[1],
        }));
        setSuggestions(items);
      } catch (err) {
        console.error('Erreur autocomplétion:', err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [value, open]);

  return (
    <div ref={wrapperRef} className="relative">
      <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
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
        className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
      />
      {open && suggestions.length > 0 && (
        <ul className="absolute z-20 left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl max-h-56 overflow-y-auto">
          {suggestions.map((item, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => {
                  onSelect(item);
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 text-sm text-zinc-200 hover:bg-zinc-800 border-b border-zinc-800/50 last:border-b-0 cursor-pointer"
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
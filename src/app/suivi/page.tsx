'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Car, Search, MapPin, Clock, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';

type Course = {
  id: string;
  client_name: string;
  pickup_address: string;
  dropoff_address: string;
  pickup_datetime: string;
  is_round_trip: boolean | null;
  return_datetime: string | null;
  estimated_price: number | null;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
};

export default function SuiviPage() {
  const [query, setQuery] = useState('');
  const [courses, setCourses] = useState<Course[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;

    setLoading(true);
    setSearched(true);

    const column = cleaned.includes('@') ? 'client_email' : 'client_phone';
    const { data, error } = await supabase
      .from('reservations')
      .select(
        'id, client_name, pickup_address, dropoff_address, pickup_datetime, is_round_trip, return_datetime, estimated_price, status'
      )
      .eq(column, cleaned)
      .order('pickup_datetime', { ascending: false });

    if (!error && data) {
      setCourses(data as Course[]);
    } else {
      setCourses([]);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col transition-colors">
      <main className="flex-1 p-4 sm:p-8">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-4">
            <div className="flex items-center gap-2 font-semibold text-lg">
              <Car className="w-6 h-6 text-amber-500 dark:text-amber-400" />
              <span>
                Suivi de <span className="text-amber-500 dark:text-amber-400">mes courses</span>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              >
                <ArrowLeft className="w-4 h-4" /> Retour
              </Link>
            </div>
          </div>

          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Votre téléphone (ex: 06 12 34 56 78) ou email"
              className="flex-1 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold px-4 py-2.5 rounded-lg text-sm transition cursor-pointer"
            >
              <Search className="w-4 h-4" /> {loading ? '...' : 'Chercher'}
            </button>
          </form>

          {searched && !loading && courses.length === 0 && (
            <p className="text-center text-zinc-500 dark:text-zinc-400 py-8 text-sm">
              Aucune course trouvée pour « {query} ». Vérifiez le format utilisé lors de la réservation.
            </p>
          )}

          <div className="space-y-4">
            {courses.map((c) => (
              <div
                key={c.id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3 shadow-sm dark:shadow-none"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-1">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {c.is_round_trip ? 'Aller : ' : ''}
                      {new Date(c.pickup_datetime).toLocaleString('fr-FR', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                    {c.is_round_trip && c.return_datetime && (
                      <span className="block text-xs text-emerald-600 dark:text-emerald-400 pl-5">
                        Retour :{' '}
                        {new Date(c.return_datetime).toLocaleString('fr-FR', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {c.is_round_trip && (
                      <span className="text-xs px-2.5 py-1 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 font-medium">
                        Aller-retour
                      </span>
                    )}
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                        c.status === 'pending'
                          ? 'bg-amber-400/15 text-amber-700 dark:bg-amber-400/10 dark:text-amber-400'
                          : c.status === 'confirmed'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-400'
                          : c.status === 'completed'
                          ? 'bg-blue-500/15 text-blue-700 dark:bg-blue-400/10 dark:text-blue-400'
                          : 'bg-red-500/15 text-red-700 dark:bg-red-400/10 dark:text-red-400'
                      }`}
                    >
                      {c.status === 'pending'
                        ? 'En attente de validation'
                        : c.status === 'confirmed'
                        ? 'Confirmée'
                        : c.status === 'completed'
                        ? 'Terminée'
                        : 'Annulée'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
                  <p className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
                    <span>{c.pickup_address}</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{c.dropoff_address}</span>
                  </p>
                </div>

                {c.estimated_price && (
                  <p className="text-right text-amber-600 dark:text-amber-400 font-semibold text-sm">
                    Tarif estimé : {c.estimated_price} €
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800/70 bg-white/75 dark:bg-zinc-950/60 backdrop-blur-md py-6 mt-12">
        <div className="max-w-2xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <p>© 2026 VTC Privé Marseille. Tous droits réservés.</p>
          <p>
            Site conçu et développé par{' '}
            <span className="text-amber-600 dark:text-amber-400 font-medium">Merwane Chouiter</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
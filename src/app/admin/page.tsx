'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Check, X, LogOut, Car, Clock, CheckCircle2, MapPin, Navigation, Trash2 } from 'lucide-react';
import Link from 'next/link';

type Reservation = {
  id: string;
  client_name: string;
  client_phone: string;
  client_email: string | null;
  pickup_address: string;
  dropoff_address: string;
  pickup_datetime: string;
  is_round_trip: boolean | null;
  return_datetime: string | null;
  passengers: number;
  luggage: number;
  estimated_price: number | null;
  distance_km: number | null;
  duration_min: number | null;
  notes: string | null;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
};

export default function AdminPage() {
  const [session, setSession] = useState<boolean>(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  const loadReservations = async () => {
    const { data, error } = await supabase
      .from('reservations')
      .select('*')
      .order('pickup_datetime', { ascending: true });
    if (!error && data) setReservations(data as Reservation[]);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setSession(true);
        loadReservations();
      }
      setLoading(false);
    });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError('Email ou mot de passe incorrect.');
    } else {
      setSession(true);
      loadReservations();
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(false);
    setReservations([]);
  };

  const updateStatus = async (r: Reservation, status: Reservation['status']) => {
    const { error } = await supabase.from('reservations').update({ status }).eq('id', r.id);
    if (!error) {
      if (status === 'confirmed' || status === 'cancelled') {
        fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: status,
            to: r.client_email,
            clientName: r.client_name,
            clientPhone: r.client_phone,
            pickup: r.pickup_address,
            dropoff: r.dropoff_address,
            datetime: r.pickup_datetime,
            isRoundTrip: Boolean(r.is_round_trip),
            returnDatetime: r.return_datetime,
            price: r.estimated_price,
          }),
        }).catch(() => {});
      }
      loadReservations();
    }
  };

  const deleteReservation = async (id: string) => {
    const ok = window.confirm('Supprimer définitivement cette réservation ?');
    if (!ok) return;

    const { data, error } = await supabase
      .from('reservations')
      .delete()
      .eq('id', id)
      .select();

    if (error) {
      alert(`Erreur lors de la suppression : ${error.message}`);
      return;
    }

    if (!data || data.length === 0) {
      alert("Suppression bloquée par Supabase (vérifie la règle RLS DELETE).");
      return;
    }

    setReservations((prev) => prev.filter((r) => r.id !== id));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center">
        Chargement...
      </div>
    );
  }

  if (!session) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 font-semibold text-lg justify-center mb-2">
            <Car className="w-6 h-6 text-amber-400" />
            <span>Connexion Chauffeur</span>
          </div>
          {authError && <p className="text-red-400 text-sm text-center">{authError}</p>}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email admin"
            className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe"
            className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold py-2.5 rounded-lg transition cursor-pointer"
          >
            Se connecter
          </button>
          <div className="text-center">
            <Link href="/" className="text-xs text-zinc-400 hover:text-zinc-200 underline">
              Retour au site
            </Link>
          </div>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Car className="w-6 h-6 text-amber-400" /> Dashboard VTC
          </h1>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Déconnexion
          </button>
        </div>

        {reservations.length === 0 ? (
          <p className="text-zinc-400 text-center py-12">Aucune réservation pour le moment.</p>
        ) : (
          <div className="grid gap-5">
            {reservations.map((r) => {
              const gmapsLink = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                r.pickup_address
              )}&destination=${encodeURIComponent(r.dropoff_address)}&travelmode=driving`;

              const gmapsEmbed = `https://maps.google.com/maps?saddr=${encodeURIComponent(
                r.pickup_address
              )}&daddr=${encodeURIComponent(r.dropoff_address)}&output=embed`;

              const cleanPhone = r.client_phone.replace(/[\s.-]/g, '');

              return (
                <div
                  key={r.id}
                  className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 grid lg:grid-cols-3 gap-5"
                >
                  {/* Infos de la course */}
                  <div className="lg:col-span-2 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-xl">{r.client_name}</span>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                            r.status === 'pending'
                              ? 'bg-amber-400/10 text-amber-400'
                              : r.status === 'confirmed'
                              ? 'bg-emerald-400/10 text-emerald-400'
                              : r.status === 'completed'
                              ? 'bg-blue-400/10 text-blue-400'
                              : 'bg-red-400/10 text-red-400'
                          }`}
                        >
                          {r.status === 'pending'
                            ? 'En attente'
                            : r.status === 'confirmed'
                            ? 'Confirmée'
                            : r.status === 'completed'
                            ? 'Terminée'
                            : 'Annulée'}
                        </span>
                        {r.is_round_trip && (
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-300 font-medium">
                            Aller-retour
                          </span>
                        )}
                        {r.estimated_price && (
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-zinc-800 text-amber-400 font-semibold">
                            {r.estimated_price} €
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 text-sm text-zinc-300 pt-1">
                        <p className="flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>
                            <strong>A :</strong> {r.pickup_address}
                          </span>
                        </p>
                        <p className="flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>
                            <strong>B :</strong> {r.dropoff_address}
                          </span>
                        </p>
                      </div>

                      <p className="text-xs text-zinc-400 flex flex-wrap items-center gap-2 pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {r.is_round_trip ? 'Aller : ' : ''}
                          {new Date(r.pickup_datetime).toLocaleString('fr-FR')}
                        </span>
                        {r.is_round_trip && r.return_datetime && (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            • Retour : {new Date(r.return_datetime).toLocaleString('fr-FR')}
                          </span>
                        )}
                        <span>• {r.passengers} passager(s)</span>
                        <span>• {r.luggage} bagage(s)</span>
                        <span>
                          • Tél :{' '}
                          <a href={`tel:${cleanPhone}`} className="text-amber-400 hover:underline">
                            {r.client_phone}
                          </a>
                        </span>
                        {(r.distance_km || r.duration_min) && (
                          <span className="text-amber-300 font-medium">
                            • {r.distance_km ?? '?'} km (~{r.duration_min ?? '?'} min)
                          </span>
                        )}
                      </p>

                      {r.notes && (
                        <p className="text-xs text-amber-300/80 pt-1">Note : {r.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {r.status === 'pending' && (
                        <>
                          <button
                            onClick={() => updateStatus(r, 'confirmed')}
                            className="inline-flex items-center gap-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-medium px-3 py-2 rounded-lg text-sm cursor-pointer"
                          >
                            <Check className="w-4 h-4" /> Accepter
                          </button>
                          <button
                            onClick={() => updateStatus(r, 'cancelled')}
                            className="inline-flex items-center gap-1 bg-red-500/20 hover:bg-red-500/30 text-red-400 font-medium px-3 py-2 rounded-lg text-sm cursor-pointer"
                          >
                            <X className="w-4 h-4" /> Refuser
                          </button>
                        </>
                      )}
                      {r.status === 'confirmed' && (
                        <button
                          onClick={() => updateStatus(r, 'completed')}
                          className="inline-flex items-center gap-1 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 font-medium px-3 py-2 rounded-lg text-sm cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Terminer
                        </button>
                      )}
                      <a
                        href={gmapsLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium px-3 py-2 rounded-lg text-sm transition"
                      >
                        <Navigation className="w-4 h-4 text-amber-400" /> Ouvrir GPS
                      </a>
                      <button
                        onClick={() => deleteReservation(r.id)}
                        className="inline-flex items-center gap-1.5 bg-zinc-800 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 font-medium px-3 py-2 rounded-lg text-sm transition cursor-pointer ml-auto"
                        title="Supprimer la réservation"
                      >
                        <Trash2 className="w-4 h-4" /> Supprimer
                      </button>
                    </div>
                  </div>

                  {/* Carte Google Maps intégrée à côté */}
                  <div className="w-full h-52 lg:h-full min-h-[200px] rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950">
                    <iframe
                      title={`Itinéraire ${r.client_name}`}
                      src={gmapsEmbed}
                      className="w-full h-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
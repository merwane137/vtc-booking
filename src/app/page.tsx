'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Car, Calendar, Users, Briefcase, CheckCircle2, Phone, Route, Clock } from 'lucide-react';
import Link from 'next/link';
import AddressInput, { SelectedAddress } from '@/components/AddressInput';
import ThemeToggle from '@/components/ThemeToggle';

// Grille tarifaire modifiable facilement
const BASE_FARE = 10; // Prise en charge (€)
const PRICE_PER_KM = 1.72; // Prix au km (€)
const MIN_FARE = 25; // Course minimum (€)

export default function Home() {
  const [formData, setFormData] = useState({
    client_name: '',
    client_phone: '',
    client_email: '',
    pickup_address: '',
    dropoff_address: '',
    pickup_datetime: '',
    is_round_trip: false,
    return_datetime: '',
    passengers: 1,
    luggage: 0,
    notes: '',
  });

  const [pickupCoords, setPickupCoords] = useState<SelectedAddress | null>(null);
  const [dropoffCoords, setDropoffCoords] = useState<SelectedAddress | null>(null);
  const [estimate, setEstimate] = useState<{
    distanceKm: number;
    durationMin: number;
    price: number;
  } | null>(null);
  const [estimating, setEstimating] = useState(false);

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Date minimale autorisée pour le champ HTML (calculée uniquement côté client)
  const [minDateTime, setMinDateTime] = useState('');

  const totalPrice = estimate
    ? formData.is_round_trip
      ? estimate.price * 2
      : estimate.price
    : null;

  useEffect(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    setMinDateTime(now.toISOString().slice(0, 16));
  }, []);

  // Calcul automatique via OSRM dès que les 2 points sont sélectionnés
  useEffect(() => {
    if (!pickupCoords || !dropoffCoords) {
      setEstimate(null);
      return;
    }

    const fetchRoute = async () => {
      setEstimating(true);
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${pickupCoords.lon},${pickupCoords.lat};${dropoffCoords.lon},${dropoffCoords.lat}?overview=false`;
        const res = await fetch(url);
        const data = await res.json();

        if (data.routes && data.routes.length > 0) {
          const distanceKm = Number((data.routes[0].distance / 1000).toFixed(1));
          const durationMin = Math.round(data.routes[0].duration / 60);
          const rawPrice = BASE_FARE + distanceKm * PRICE_PER_KM;
          const price = Math.max(MIN_FARE, Math.round(rawPrice));
          setEstimate({ distanceKm, durationMin, price });
        }
      } catch (err) {
        console.error('Erreur calcul itinéraire:', err);
      } finally {
        setEstimating(false);
      }
    };

    fetchRoute();
  }, [pickupCoords, dropoffCoords]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'passengers' || name === 'luggage' ? Number(value) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // 1. Vérification du téléphone (format français : 0X XX XX XX XX ou +33 X XX XX XX XX)
    const cleanedPhone = formData.client_phone.replace(/[\s.-]/g, '');
    const phoneRegex = /^(?:(?:\+|00)33|0)[1-9]\d{8}$/;
    if (!phoneRegex.test(cleanedPhone)) {
      setError('Veuillez saisir un numéro de téléphone français valide (ex : 06 12 34 56 78).');
      return;
    }

    // 2. Vérification de l'email (s'il est renseigné)
    if (formData.client_email.trim() !== '') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      if (!emailRegex.test(formData.client_email.trim())) {
        setError('Veuillez saisir une adresse email valide (ex : nom@domaine.fr).');
        return;
      }
    }

    // 3. Vérification de la date (obligatoirement dans le futur)
    const selectedDate = new Date(formData.pickup_datetime);
    if (isNaN(selectedDate.getTime()) || selectedDate <= new Date()) {
      setError('La date et l’heure de prise en charge doivent être dans le futur.');
      return;
    }

    // 4. Vérification de la date de retour (si aller-retour)
    if (formData.is_round_trip) {
      const returnDate = new Date(formData.return_datetime);
      if (isNaN(returnDate.getTime()) || returnDate <= selectedDate) {
        setError('La date et l’heure du retour doivent être après celles de l’aller.');
        return;
      }
    }

    setLoading(true);

    try {
      const { error: insertError } = await supabase.from('reservations').insert([
        {
          client_name: formData.client_name.trim(),
          client_phone: formData.client_phone.trim(),
          client_email: formData.client_email.trim() || null,
          pickup_address: formData.pickup_address,
          dropoff_address: formData.dropoff_address,
          pickup_datetime: selectedDate.toISOString(),
          is_round_trip: formData.is_round_trip,
          return_datetime: formData.is_round_trip
            ? new Date(formData.return_datetime).toISOString()
            : null,
          passengers: formData.passengers,
          luggage: formData.luggage,
          estimated_price: totalPrice,
          distance_km: estimate ? (formData.is_round_trip ? estimate.distanceKm * 2 : estimate.distanceKm) : null,
          duration_min: estimate?.durationMin ?? null,
          notes: formData.notes.trim() || null,
          status: 'pending',
        },
      ]);

      if (insertError) throw insertError;

      // Envoi automatique des emails (client + chauffeur)
      fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'received',
          to: formData.client_email.trim() || null,
          clientName: formData.client_name.trim(),
          clientPhone: formData.client_phone.trim(),
          pickup: formData.pickup_address,
          dropoff: formData.dropoff_address,
          datetime: formData.pickup_datetime,
          isRoundTrip: formData.is_round_trip,
          returnDatetime: formData.is_round_trip ? formData.return_datetime : null,
          price: totalPrice,
        }),
      }).catch(() => {});

      setSubmitted(true);
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Erreur lors de la réservation.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const whatsappMessage = encodeURIComponent(
    `Bonjour, je viens de faire une demande de réservation VTC :\n` +
      `- Nom : ${formData.client_name}\n` +
      `- Type : ${formData.is_round_trip ? 'Aller-retour' : 'Aller simple'}\n` +
      `- Départ : ${formData.pickup_address}\n` +
      `- Arrivée : ${formData.dropoff_address}\n` +
      `- Date/Heure aller : ${formData.pickup_datetime.replace('T', ' ')}\n` +
      (formData.is_round_trip ? `- Date/Heure retour : ${formData.return_datetime.replace('T', ' ')}\n` : '') +
      (estimate && totalPrice !== null
        ? `- Estimation : ${formData.is_round_trip ? estimate.distanceKm * 2 : estimate.distanceKm} km (~${estimate.durationMin} min/trajet) • ${totalPrice} €\n`
        : '') +
      `- Passagers : ${formData.passengers} | Bagages : ${formData.luggage}`
  );

  return (
    <main className="relative min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 overflow-hidden transition-colors">
      {/* Vidéo en arrière-plan */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <video
          autoPlay
          loop
          muted
          playsInline
          poster="/corolla-vtc.jpg"
          className="w-full h-full object-cover opacity-35 dark:opacity-50"
        >
          <source src="/corolla-bg.mp4" type="video/mp4" />
        </video>
        {/* Voile adaptatif clair / sombre pour garder le texte lisible */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/80 via-white/65 to-white/95 dark:from-zinc-950/70 dark:via-zinc-950/55 dark:to-zinc-950/90" />
      </div>

      {/* Contenu au-dessus de la vidéo */}
      <div className="relative z-10 min-h-screen flex flex-col">
        <header className="border-b border-zinc-200/80 dark:border-zinc-800/70 bg-white/75 dark:bg-zinc-950/60 backdrop-blur-md sticky top-0 z-20">
          <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-lg tracking-wide">
              <Car className="w-6 h-6 text-amber-500 dark:text-amber-400" />
              <span>
                VTC <span className="text-amber-500 dark:text-amber-400">Privé</span>
              </span>
            </div>
            <div className="flex items-center gap-3 sm:gap-4">
              <Link
                href="/suivi"
                className="text-xs text-zinc-600 hover:text-amber-600 dark:text-zinc-300 dark:hover:text-amber-400"
              >
                Mes courses
              </Link>
              <Link
                href="/admin"
                className="text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
              >
                Espace chauffeur
              </Link>
              <ThemeToggle />
              <a
                href="#reserver"
                className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-medium px-4 py-2 rounded-lg text-sm transition"
              >
                Réserver
              </a>
            </div>
          </div>
        </header>

        <section className="flex-1 max-w-5xl w-full mx-auto px-4 py-12 grid md:grid-cols-2 gap-10 items-start">
          <div className="space-y-6">
            <span className="inline-block text-xs font-semibold uppercase tracking-widest text-amber-600 dark:text-amber-400 bg-amber-400/15 dark:bg-amber-400/10 border border-amber-500/30 dark:border-amber-400/20 px-3 py-1 rounded-full">
              Chauffeur privé sur réservation
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold leading-tight">
              Vos trajets sur mesure, en toute sérénité.
            </h1>
            <p className="text-zinc-600 dark:text-zinc-300 text-lg">
              Transferts gare &amp; aéroport, déplacements professionnels ou longue distance.
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white/80 dark:bg-zinc-900/70 backdrop-blur-md border border-zinc-200 dark:border-zinc-700/60 shadow-sm">
                <p className="font-semibold text-amber-600 dark:text-amber-400">
                  Aéroport Marseille Provence
                </p>
                <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1">À partir de 40 €</p>
              </div>
              <div className="p-4 rounded-xl bg-white/80 dark:bg-zinc-900/70 backdrop-blur-md border border-zinc-200 dark:border-zinc-700/60 shadow-sm">
                <p className="font-semibold text-amber-600 dark:text-amber-400">
                  Gare Saint-Charles
                </p>
                <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1">À partir de 20 €</p>
              </div>
            </div>
          </div>

          <div
            id="reserver"
            className="bg-white/85 dark:bg-zinc-900/75 backdrop-blur-md border border-zinc-200 dark:border-zinc-700/60 rounded-2xl p-6 shadow-2xl"
          >
            {submitted ? (
              <div className="text-center py-8 space-y-4">
                <CheckCircle2 className="w-14 h-14 text-emerald-500 dark:text-emerald-400 mx-auto" />
                <h2 className="text-2xl font-bold">Demande envoyée !</h2>
                <p className="text-zinc-600 dark:text-zinc-300 text-sm">
                  Merci <strong>{formData.client_name}</strong>. Votre demande est enregistrée.
                </p>
                <div className="flex flex-col gap-3 pt-4">
                  <a
                    href={`https://wa.me/33600000000?text=${whatsappMessage}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold py-2.5 px-4 rounded-lg transition"
                  >
                    <Phone className="w-4 h-4" />
                    Envoyer sur WhatsApp
                  </a>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setEstimate(null);
                      setPickupCoords(null);
                      setDropoffCoords(null);
                      setFormData({
                        client_name: '',
                        client_phone: '',
                        client_email: '',
                        pickup_address: '',
                        dropoff_address: '',
                        pickup_datetime: '',
                        is_round_trip: false,
                        return_datetime: '',
                        passengers: 1,
                        luggage: 0,
                        notes: '',
                      });
                    }}
                    className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white underline cursor-pointer"
                  >
                    Faire une autre réservation
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="text-xl font-semibold mb-2">Demander une course</h2>

                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950/80 border border-zinc-200 dark:border-zinc-700/70">
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        is_round_trip: false,
                        return_datetime: '',
                      }))
                    }
                    className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                      !formData.is_round_trip
                        ? 'bg-amber-400 text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    Aller simple
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        is_round_trip: true,
                      }))
                    }
                    className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                      formData.is_round_trip
                        ? 'bg-amber-400 text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    Aller-retour
                  </button>
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
                    {error}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                      Nom complet *
                    </label>
                    <input
                      required
                      type="text"
                      name="client_name"
                      value={formData.client_name}
                      onChange={handleChange}
                      placeholder="Jean Dupont"
                      className="w-full rounded-lg bg-white dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                      Téléphone *
                    </label>
                    <input
                      required
                      type="tel"
                      inputMode="tel"
                      name="client_phone"
                      value={formData.client_phone}
                      onChange={handleChange}
                      placeholder="06 12 34 56 78"
                      className="w-full rounded-lg bg-white dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                    Email (optionnel)
                  </label>
                  <input
                    type="email"
                    name="client_email"
                    value={formData.client_email}
                    onChange={handleChange}
                    placeholder="jean@email.com"
                    className="w-full rounded-lg bg-white dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                  />
                </div>

                <AddressInput
                  label="Adresse de départ *"
                  placeholder="Ex: 10 rue de la République, Marseille"
                  value={formData.pickup_address}
                  onChange={(val) => {
                    setFormData((prev) => ({ ...prev, pickup_address: val }));
                    setPickupCoords(null);
                  }}
                  onSelect={(addr) => {
                    setFormData((prev) => ({ ...prev, pickup_address: addr.label }));
                    setPickupCoords(addr);
                  }}
                  iconColor="text-amber-500 dark:text-amber-400"
                />

                <AddressInput
                  label="Adresse d'arrivée *"
                  placeholder="Ex: Aéroport Marseille Provence"
                  value={formData.dropoff_address}
                  onChange={(val) => {
                    setFormData((prev) => ({ ...prev, dropoff_address: val }));
                    setDropoffCoords(null);
                  }}
                  onSelect={(addr) => {
                    setFormData((prev) => ({ ...prev, dropoff_address: addr.label }));
                    setDropoffCoords(addr);
                  }}
                  iconColor="text-emerald-500 dark:text-emerald-400"
                />

                {estimating && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 animate-pulse">
                    Calcul de la distance et du tarif...
                  </p>
                )}

                {estimate && totalPrice !== null && (
                  <div className="p-3.5 rounded-xl bg-amber-400/15 dark:bg-amber-400/10 border border-amber-500/30 dark:border-amber-400/30 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <p className="text-xs text-amber-700 dark:text-amber-300 font-medium flex items-center gap-1.5">
                        <Route className="w-3.5 h-3.5" />{' '}
                        {formData.is_round_trip
                          ? `Aller-retour • ${estimate.distanceKm * 2} km`
                          : `${estimate.distanceKm} km`}
                        <span className="text-zinc-400 dark:text-zinc-500">•</span>
                        <Clock className="w-3.5 h-3.5" /> ~{estimate.durationMin} min
                      </p>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                        Tarif estimé (hors majoration nuit/férié)
                      </p>
                    </div>
                    <p className="text-xl font-bold text-amber-600 dark:text-amber-400">
                      {totalPrice} €
                    </p>
                  </div>
                )}

                <div>
                  <label className="flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                    <Calendar className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />{' '}
                    {formData.is_round_trip ? "Date et heure de l'aller *" : 'Date et heure *'}
                  </label>
                  <input
                    required
                    type="datetime-local"
                    name="pickup_datetime"
                    min={minDateTime || undefined}
                    value={formData.pickup_datetime}
                    onChange={handleChange}
                    className="w-full rounded-lg bg-white dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus:border-amber-400 dark:[color-scheme:dark]"
                  />
                </div>

                {formData.is_round_trip && (
                  <div>
                    <label className="flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                      <Calendar className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> Date et heure du retour *
                    </label>
                    <input
                      required
                      type="datetime-local"
                      name="return_datetime"
                      min={formData.pickup_datetime || minDateTime || undefined}
                      value={formData.return_datetime}
                      onChange={handleChange}
                      className="w-full rounded-lg bg-white dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus:border-amber-400 dark:[color-scheme:dark]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                      <Users className="w-3.5 h-3.5" /> Passagers
                    </label>
                    <input
                      type="number"
                      name="passengers"
                      min={1}
                      max={4}
                      value={formData.passengers}
                      onChange={handleChange}
                      className="w-full rounded-lg bg-white dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                      <Briefcase className="w-3.5 h-3.5" /> Bagages
                    </label>
                    <input
                      type="number"
                      name="luggage"
                      min={0}
                      max={6}
                      value={formData.luggage}
                      onChange={handleChange}
                      className="w-full rounded-lg bg-white dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                    Précisions (n° de vol, siège bébé...)
                  </label>
                  <textarea
                    name="notes"
                    rows={2}
                    value={formData.notes}
                    onChange={handleChange}
                    placeholder="Informations utiles pour le chauffeur"
                    className="w-full rounded-lg bg-white dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus:border-amber-400 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-zinc-950 font-semibold py-3 rounded-lg transition cursor-pointer"
                >
                  {loading ? 'Envoi en cours...' : 'Envoyer la demande'}
                </button>
              </form>
            )}
          </div>
        </section>

        <footer className="border-t border-zinc-200/80 dark:border-zinc-800/70 bg-white/75 dark:bg-zinc-950/60 backdrop-blur-md py-6 mt-12">
          <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <p>© 2026 VTC Privé Marseille. Tous droits réservés.</p>
            <p>
              Site conçu et développé par{' '}
              <span className="text-amber-600 dark:text-amber-400 font-medium">Merwane Chouiter</span>
            </p>
          </div>
        </footer>
      </div>
    </main>
  );
}
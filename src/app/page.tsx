'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Car, Calendar, MapPin, Users, Briefcase, CheckCircle2, Phone } from 'lucide-react';
import Link from 'next/link';

export default function Home() {
  const [formData, setFormData] = useState({
    client_name: '',
    client_phone: '',
    client_email: '',
    pickup_address: '',
    dropoff_address: '',
    pickup_datetime: '',
    passengers: 1,
    luggage: 0,
    notes: '',
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'passengers' || name === 'luggage' ? Number(value) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error: insertError } = await supabase.from('reservations').insert([
        {
          client_name: formData.client_name,
          client_phone: formData.client_phone,
          client_email: formData.client_email || null,
          pickup_address: formData.pickup_address,
          dropoff_address: formData.dropoff_address,
          pickup_datetime: new Date(formData.pickup_datetime).toISOString(),
          passengers: formData.passengers,
          luggage: formData.luggage,
          notes: formData.notes || null,
          status: 'pending',
        },
      ]);

      if (insertError) throw insertError;
      setSubmitted(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur lors de la réservation.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const whatsappMessage = encodeURIComponent(
    `Bonjour, je viens de faire une demande de réservation VTC :\n` +
      `- Nom : ${formData.client_name}\n` +
      `- Départ : ${formData.pickup_address}\n` +
      `- Arrivée : ${formData.dropoff_address}\n` +
      `- Date/Heure : ${formData.pickup_datetime.replace('T', ' ')}\n` +
      `- Passagers : ${formData.passengers} | Bagages : ${formData.luggage}`
  );

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-lg tracking-wide">
            <Car className="w-6 h-6 text-amber-400" />
            <span>VTC <span className="text-amber-400">Privé</span></span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/admin" className="text-xs text-zinc-400 hover:text-zinc-200">
              Espace chauffeur
            </Link>
            <a
              href="#reserver"
              className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-medium px-4 py-2 rounded-lg text-sm transition"
            >
              Réserver
            </a>
          </div>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-4 py-14 grid md:grid-cols-2 gap-10 items-start">
        <div className="space-y-6">
          <span className="inline-block text-xs font-semibold uppercase tracking-widest text-amber-400 bg-amber-400/10 border border-amber-400/20 px-3 py-1 rounded-full">
            Chauffeur privé sur réservation
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold leading-tight">
            Vos trajets sur mesure, en toute sérénité.
          </h1>
          <p className="text-zinc-400 text-lg">
            Transferts gare & aéroport, déplacements professionnels ou longue distance. Réservez votre chauffeur en moins d&apos;une minute.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
              <p className="font-semibold text-amber-400">Aéroport Marseille</p>
              <p className="text-sm text-zinc-400 mt-1">À partir de 60 €</p>
            </div>
            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
              <p className="font-semibold text-amber-400">Gare Saint-Charles</p>
              <p className="text-sm text-zinc-400 mt-1">À partir de 30 €</p>
            </div>
          </div>
        </div>

        <div id="reserver" className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl">
          {submitted ? (
            <div className="text-center py-8 space-y-4">
              <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto" />
              <h2 className="text-2xl font-bold">Demande envoyée !</h2>
              <p className="text-zinc-400 text-sm">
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
                    setFormData({
                      client_name: '',
                      client_phone: '',
                      client_email: '',
                      pickup_address: '',
                      dropoff_address: '',
                      pickup_datetime: '',
                      passengers: 1,
                      luggage: 0,
                      notes: '',
                    });
                  }}
                  className="text-sm text-zinc-400 hover:text-zinc-200 underline"
                >
                  Faire une autre réservation
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="text-xl font-semibold mb-2">Demander une course</h2>
              {error && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                  {error}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Nom complet *</label>
                  <input required type="text" name="client_name" value={formData.client_name} onChange={handleChange} placeholder="Jean Dupont" className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400" />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Téléphone *</label>
                  <input required type="tel" name="client_phone" value={formData.client_phone} onChange={handleChange} placeholder="06 12 34 56 78" className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400" />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Email (optionnel)</label>
                <input type="email" name="client_email" value={formData.client_email} onChange={handleChange} placeholder="jean@email.com" className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400" />
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" /> Adresse de départ *
                </label>
                <input required type="text" name="pickup_address" value={formData.pickup_address} onChange={handleChange} placeholder="Ex: 10 rue de la République, Marseille" className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400" />
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Adresse d&apos;arrivée *
                </label>
                <input required type="text" name="dropoff_address" value={formData.dropoff_address} onChange={handleChange} placeholder="Ex: Aéroport Marseille Provence" className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400" />
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" /> Date et heure *
                </label>
                <input required type="datetime-local" name="pickup_datetime" value={formData.pickup_datetime} onChange={handleChange} className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400 [color-scheme:dark]" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                    <Users className="w-3.5 h-3.5" /> Passagers
                  </label>
                  <input type="number" name="passengers" min={1} max={7} value={formData.passengers} onChange={handleChange} className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400" />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                    <Briefcase className="w-3.5 h-3.5" /> Bagages
                  </label>
                  <input type="number" name="luggage" min={0} max={10} value={formData.luggage} onChange={handleChange} className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400" />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Précisions (n° de vol, siège bébé...)</label>
                <textarea name="notes" rows={2} value={formData.notes} onChange={handleChange} placeholder="Informations utiles pour le chauffeur" className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-amber-400 resize-none" />
              </div>

              <button type="submit" disabled={loading} className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-zinc-950 font-semibold py-3 rounded-lg transition cursor-pointer">
                {loading ? 'Envoi en cours...' : 'Envoyer la demande'}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
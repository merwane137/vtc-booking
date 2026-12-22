import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = 'VTC Privé <onboarding@resend.dev>';
const DRIVER_EMAIL = process.env.DRIVER_EMAIL;

export async function GET() {
  const startOfTomorrow = new Date();
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
  startOfTomorrow.setHours(0, 0, 0, 0);

  const endOfTomorrow = new Date(startOfTomorrow);
  endOfTomorrow.setHours(23, 59, 59, 999);

  // Récupère uniquement les courses confirmées prévues DEMAIN (00h00 -> 23h59)
  const { data: courses, error } = await supabase
    .from('reservations')
    .select('*')
    .eq('status', 'confirmed')
    .gte('pickup_datetime', startOfTomorrow.toISOString())
    .lte('pickup_datetime', endOfTomorrow.toISOString());

  if (error || !courses) {
    return NextResponse.json({ error: error?.message || 'Aucune donnée' }, { status: 500 });
  }

  for (const r of courses) {
    const formattedDate = new Date(r.pickup_datetime).toLocaleString('fr-FR', {
      dateStyle: 'full',
      timeStyle: 'short',
    });

    const recapHtml = `
      <div style="background:#18181b; border:1px solid #27272a; padding:16px; border-radius:8px; margin:16px 0;">
        <p style="margin:4px 0;"><strong>Client :</strong> ${r.client_name} (${r.client_phone})</p>
        <p style="margin:4px 0;"><strong>Date / Heure :</strong> ${formattedDate}</p>
        <p style="margin:4px 0;"><strong>Départ :</strong> ${r.pickup_address}</p>
        <p style="margin:4px 0;"><strong>Arrivée :</strong> ${r.dropoff_address}</p>
        ${r.estimated_price ? `<p style="margin:4px 0;"><strong>Tarif :</strong> ${r.estimated_price} €</p>` : ''}
      </div>
    `;

    // Rappel au client
    if (r.client_email) {
      await resend.emails.send({
        from: FROM_EMAIL,
        to: [r.client_email],
        subject: 'Rappel : votre course VTC de demain',
        html: `<div style="font-family:Arial,sans-serif;background:#09090b;color:#f4f4f5;padding:24px;border-radius:12px;">
          <h2 style="color:#fbbf24;">Rappel de rendez-vous</h2>
          <p>Bonjour <strong>${r.client_name}</strong>, votre chauffeur privé vous attend demain.</p>
          ${recapHtml}
        </div>`,
      });
    }

    // Rappel au chauffeur
    if (DRIVER_EMAIL) {
      await resend.emails.send({
        from: FROM_EMAIL,
        to: [DRIVER_EMAIL],
        subject: `Rappel course demain — ${r.client_name}`,
        html: `<div style="font-family:Arial,sans-serif;background:#09090b;color:#f4f4f5;padding:24px;border-radius:12px;">
          <h2 style="color:#34d399;">Course confirmée demain</h2>
          ${recapHtml}
        </div>`,
      });
    }
  }

  return NextResponse.json({ sentForCourses: courses.length });
}
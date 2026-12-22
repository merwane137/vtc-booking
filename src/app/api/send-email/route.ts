import { NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

// En mode test : onboarding@resend.dev
// Dès que vtc-marseille.eu.org est validé, remplace par :
// 'VTC Privé <reservation@vtc-marseille.eu.org>'
const FROM_EMAIL = 'VTC Privé <onboarding@resend.dev>';
const DRIVER_EMAIL = process.env.DRIVER_EMAIL;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      type,
      to,
      clientName,
      clientPhone,
      pickup,
      dropoff,
      datetime,
      isRoundTrip,
      returnDatetime,
      price,
    } = body;

    const formattedDate = new Date(datetime).toLocaleString('fr-FR', {
      dateStyle: 'full',
      timeStyle: 'short',
    });

    const formattedReturnDate =
      isRoundTrip && returnDatetime
        ? new Date(returnDatetime).toLocaleString('fr-FR', {
            dateStyle: 'full',
            timeStyle: 'short',
          })
        : null;

    const cleanPhone = clientPhone ? String(clientPhone).replace(/[\s.-]/g, '') : '';

    const recapHtml = `
      <div style="background:#18181b; border:1px solid #27272a; padding:16px; border-radius:8px; margin:20px 0;">
        <p style="margin:4px 0;"><strong>Client :</strong> ${clientName}</p>
        ${
          clientPhone
            ? `<p style="margin:4px 0;"><strong>Téléphone :</strong> <a href="tel:${cleanPhone}" style="color:#fbbf24; text-decoration:none;">${clientPhone}</a></p>`
            : ''
        }
        <p style="margin:4px 0;"><strong>Type de trajet :</strong> ${isRoundTrip ? 'Aller-retour' : 'Aller simple'}</p>
        <p style="margin:4px 0;"><strong>${isRoundTrip ? 'Aller' : 'Date / Heure'} :</strong> ${formattedDate}</p>
        ${
          formattedReturnDate
            ? `<p style="margin:4px 0;"><strong>Retour :</strong> ${formattedReturnDate}</p>`
            : ''
        }
        <p style="margin:4px 0;"><strong>Départ :</strong> ${pickup}</p>
        <p style="margin:4px 0;"><strong>Arrivée :</strong> ${dropoff}</p>
        ${price ? `<p style="margin:4px 0;"><strong>Tarif estimé :</strong> ${price} €</p>` : ''}
      </div>
    `;

    // 1. Email au CLIENT (s'il a renseigné son email)
    if (to) {
      let subject = 'Mise à jour de votre réservation VTC';
      let title = 'Information sur votre course';
      let message = '';

      if (type === 'received') {
        subject = 'Demande de réservation VTC bien reçue';
        title = 'Demande enregistrée';
        message = `Votre demande de course${isRoundTrip ? ' (aller-retour)' : ''} pour le <strong>${formattedDate}</strong> a bien été transmise au chauffeur. Vous recevrez une confirmation rapidement.`;
      } else if (type === 'confirmed') {
        subject = 'Votre course VTC est confirmée !';
        title = 'Course confirmée';
        message = `Bonne nouvelle : votre chauffeur a <strong>confirmé</strong> votre réservation${isRoundTrip ? ' (aller-retour)' : ''} pour le <strong>${formattedDate}</strong>.`;
      } else if (type === 'cancelled') {
        subject = 'Votre demande de course VTC';
        title = 'Course indisponible';
        message = `Malheureusement, votre chauffeur n'est pas disponible pour le créneau du <strong>${formattedDate}</strong>.`;
      } else if (type === 'reminder') {
        subject = 'Rappel : votre course VTC de demain';
        title = 'Rappel de rendez-vous';
        message = `Petit rappel : votre chauffeur privé vous attend le <strong>${formattedDate}</strong>.`;
      }

      await resend.emails.send({
        from: FROM_EMAIL,
        to: [to],
        subject,
        html: `
          <div style="font-family: Arial, sans-serif; background:#09090b; color:#f4f4f5; padding:24px; border-radius:12px;">
            <h2 style="color:#fbbf24; margin-top:0;">${title}</h2>
            <p>Bonjour <strong>${clientName}</strong>,</p>
            <p>${message}</p>
            ${recapHtml}
            <p style="font-size:12px; color:#a1a1aa;">VTC Privé Marseille</p>
          </div>
        `,
      });
    }

    // 2. Email au CHAUFFEUR (sur toutes les étapes : reçue, confirmée, refusée, rappel)
    if (DRIVER_EMAIL) {
      let driverSubject = `Notification VTC — ${clientName}`;
      let driverTitle = 'Mise à jour de course';

      if (type === 'received') {
        driverSubject = `Nouvelle demande VTC${isRoundTrip ? ' (A/R)' : ''} — ${clientName}`;
        driverTitle = 'Nouvelle demande à valider';
      } else if (type === 'confirmed') {
        driverSubject = `Course confirmée — ${clientName}`;
        driverTitle = 'Course acceptée et confirmée';
      } else if (type === 'cancelled') {
        driverSubject = `Course refusée — ${clientName}`;
        driverTitle = 'Course annulée / refusée';
      } else if (type === 'reminder') {
        driverSubject = `Rappel course demain — ${clientName}`;
        driverTitle = 'Rappel de course (24h)';
      }

      await resend.emails.send({
        from: FROM_EMAIL,
        to: [DRIVER_EMAIL],
        subject: driverSubject,
        html: `
          <div style="font-family: Arial, sans-serif; background:#09090b; color:#f4f4f5; padding:24px; border-radius:12px;">
            <h2 style="color:#34d399; margin-top:0;">${driverTitle}</h2>
            ${recapHtml}
            <p style="font-size:13px; color:#d4d4d8;">Rendez-vous sur votre dashboard <strong>/admin</strong> pour gérer cette course.</p>
          </div>
        `,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Erreur email:', err);
    return NextResponse.json({ error: 'Erreur interne' }, { status: 500 });
  }
}
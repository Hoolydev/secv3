import { NextResponse } from "next/server";
import { getSettings, getCredential } from "@/lib/settings-server";
import { getEvents } from "@/lib/google-calendar";
import { createMessage, findOrCreateContact, findOrCreateConversation } from "@/lib/messaging";
import { prisma } from "@/lib/prisma";
import OpenAI from "openai";

export const maxDuration = 60;

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getSettings();
  if (settings.calendars.length === 0) {
    return NextResponse.json({ ok: true, message: "No calendars configured" });
  }

  // Need a default inbox for sending reminders
  const defaultInbox = await prisma.inbox.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  });
  if (!defaultInbox) {
    return NextResponse.json({ ok: true, message: "No active inbox" });
  }

  const now = new Date();
  const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  let remindersSent = 0;

  for (const calendar of settings.calendars) {
    const eventsData = await getEvents(
      calendar.calendarId,
      now.toISOString(),
      weekFromNow.toISOString()
    );
    const events = eventsData.items || [];

    for (const event of events) {
      if (!event.start?.dateTime || !event.description) continue;

      const phoneMatch = event.description.match(/(?:Telefone|Tel|Phone):?\s*(\+?\d[\d\s-]{8,})/i);
      if (!phoneMatch) continue;
      const phone = phoneMatch[1].replace(/[\s-]/g, "");

      const eventStart = new Date(event.start.dateTime);
      const hoursUntil = (eventStart.getTime() - now.getTime()) / (60 * 60 * 1000);

      for (const cadenceHour of settings.reminderCadenceHours) {
        if (Math.abs(hoursUntil - cadenceHour) > 5 / 60) continue;

        const existing = await prisma.reminderLog.findUnique({
          where: {
            eventId_hoursBefore: {
              eventId: event.id,
              hoursBefore: cadenceHour,
            },
          },
        });
        if (existing) continue;

        // Use internal contact/conversation management
        const contact = await findOrCreateContact(phone);
        const conversation = await findOrCreateConversation(contact.id, defaultInbox.id);

        const reminderText = await generateReminder(
          event.summary || "Consulta",
          eventStart,
          cadenceHour
        );

        await createMessage(conversation.id, reminderText, "BOT");

        await prisma.reminderLog.create({
          data: {
            eventId: event.id,
            calendarId: calendar.calendarId,
            hoursBefore: cadenceHour,
          },
        });

        remindersSent++;
      }
    }
  }

  return NextResponse.json({ ok: true, remindersSent });
}

async function generateReminder(
  eventTitle: string,
  eventDate: Date,
  hoursBefore: number
): Promise<string> {
  try {
    const cred = await getCredential("openai");
    if (!cred?.apiKey) throw new Error("No OpenAI key");

    const settings = await getSettings();
    const openai = new OpenAI({ apiKey: cred.apiKey });

    const dateStr = eventDate.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const timeStr = eventDate.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const response = await openai.chat.completions.create({
      model: settings.auxiliaryModel,
      messages: [
        {
          role: "system",
          content: "Voce e uma secretaria virtual simpatica. Gere uma mensagem curta e amigavel de lembrete de consulta para WhatsApp.",
        },
        {
          role: "user",
          content: `Gere um lembrete para a consulta "${eventTitle}" agendada para ${dateStr} as ${timeStr}. Faltam ${hoursBefore} hora(s).`,
        },
      ],
    });

    return response.choices[0].message.content || `Lembrete: sua consulta esta agendada para ${dateStr} as ${timeStr}.`;
  } catch {
    const dateStr = eventDate.toLocaleDateString("pt-BR");
    const timeStr = eventDate.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return `Ola! Lembrando que sua consulta "${eventTitle}" esta agendada para ${dateStr} as ${timeStr}. Ate la!`;
  }
}

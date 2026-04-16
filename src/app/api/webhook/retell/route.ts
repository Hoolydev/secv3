import { NextResponse } from "next/server";
import { findAvailableSlots, createEvent, getEvents } from "@/lib/google-calendar";
import { getPaymentProvider } from "@/lib/payments";
import { getSettings } from "@/lib/settings-server";
import { prisma } from "@/lib/prisma";

export const maxDuration = 30;

interface RetellWebhook {
  action: string;
  args: Record<string, string>;
  call?: { from_number?: string };
}

export async function POST(request: Request) {
  const body = (await request.json()) as RetellWebhook;
  const settings = await getSettings();
  const phone = body.call?.from_number || "";

  switch (body.action) {
    case "buscar_janelas_disponiveis": {
      const calendarId = body.args.id_agenda || settings.calendars[0]?.calendarId;
      if (!calendarId) return NextResponse.json({ result: "Nenhuma agenda configurada" });

      const slots = await findAvailableSlots(
        calendarId,
        body.args.periodo_inicio,
        body.args.periodo_fim,
        settings.appointmentDurationMinutes
      );
      return NextResponse.json({ result: slots });
    }

    case "criar_agendamento": {
      const calendarId = body.args.id_agenda || settings.calendars[0]?.calendarId;
      if (!calendarId) return NextResponse.json({ result: "Nenhuma agenda configurada" });

      const durationMs = settings.appointmentDurationMinutes * 60000;
      const endTime = new Date(new Date(body.args.evento_inicio).getTime() + durationMs).toISOString();

      const event = await createEvent(
        calendarId,
        body.args.titulo || "Consulta",
        `${body.args.descricao || ""}\nTelefone: ${phone}`,
        body.args.evento_inicio,
        endTime
      );
      return NextResponse.json({ result: event });
    }

    case "buscar_agendamentos_contato": {
      const calendarId = body.args.id_agenda || settings.calendars[0]?.calendarId;
      if (!calendarId) return NextResponse.json({ result: [] });

      const now = new Date().toISOString();
      const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const events = await getEvents(calendarId, now, future);
      const filtered = (events.items || []).filter(
        (e: { description?: string }) => e.description?.includes(phone)
      );
      return NextResponse.json({ result: filtered });
    }

    case "criar_buscar_cobranca": {
      const provider = await getPaymentProvider();
      let customer = await provider.findCustomer(body.args.cpf);
      if (!customer) {
        customer = await provider.createCustomer(body.args.nome, body.args.cpf, phone);
      }
      const payment = await provider.createPayment(
        customer.id,
        settings.paymentAmount,
        body.args.vencimento,
        "Consulta"
      );
      return NextResponse.json({ result: payment });
    }

    case "buscar_historico_conversa": {
      const sessionId = `retell_${phone}`;
      const history = await prisma.messageHistory.findMany({
        where: { sessionId },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      return NextResponse.json({ result: history });
    }

    default:
      return NextResponse.json({ result: "Ação desconhecida" }, { status: 400 });
  }
}

import OpenAI from "openai";
import { getCredential, getSettings } from "@/lib/settings-server";
import { prisma } from "@/lib/prisma";
import { findAvailableSlots, createEvent, deleteEvent } from "@/lib/google-calendar";
import {
  createMessage,
  addConversationLabels,
  updateContact,
  addReaction,
  toggleAI,
  updateConversationStatus,
} from "@/lib/messaging";

async function getOpenAIClient() {
  const cred = await getCredential("openai");
  if (!cred?.apiKey) throw new Error("OpenAI API key not configured");
  return new OpenAI({ apiKey: cred.apiKey });
}

// Tool definitions for the AI agent
const TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "buscar_janelas_disponiveis",
      description: "Busca horarios disponiveis para agendamento no Google Calendar",
      parameters: {
        type: "object",
        properties: {
          periodo_inicio: { type: "string", description: "Data/hora inicio ISO 8601" },
          periodo_fim: { type: "string", description: "Data/hora fim ISO 8601" },
          id_agenda: { type: "string", description: "ID do Google Calendar" },
        },
        required: ["periodo_inicio", "periodo_fim", "id_agenda"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "criar_agendamento",
      description: "Cria um agendamento no Google Calendar",
      parameters: {
        type: "object",
        properties: {
          evento_inicio: { type: "string", description: "Data/hora do evento ISO 8601" },
          titulo: { type: "string", description: "Titulo do evento" },
          descricao: { type: "string", description: "Descricao com dados do paciente e telefone" },
          id_agenda: { type: "string", description: "ID do Google Calendar" },
        },
        required: ["evento_inicio", "titulo", "descricao", "id_agenda"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "desmarcar_agendamento",
      description: "Cancela um agendamento no Google Calendar",
      parameters: {
        type: "object",
        properties: {
          id_evento: { type: "string", description: "ID do evento no Google Calendar" },
          id_agenda: { type: "string", description: "ID do Google Calendar" },
        },
        required: ["id_evento", "id_agenda"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "escalar_humano",
      description: "Transfere o atendimento para um humano. Use quando nao conseguir resolver ou quando solicitado.",
      parameters: {
        type: "object",
        properties: {
          resumo: { type: "string", description: "Resumo da conversa ate agora" },
        },
        required: ["resumo"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "criar_cobranca",
      description: "Cria uma cobranca de pagamento (PIX, Stripe ou Mercado Pago conforme configurado)",
      parameters: {
        type: "object",
        properties: {
          nome: { type: "string", description: "Nome do cliente" },
          cpf: { type: "string", description: "CPF do cliente (somente numeros)" },
          vencimento: { type: "string", description: "Data de vencimento YYYY-MM-DD" },
        },
        required: ["nome", "cpf", "vencimento"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "reagir_mensagem",
      description: "Reage a uma mensagem com um emoji",
      parameters: {
        type: "object",
        properties: {
          emoji: { type: "string", description: "Emoji para reagir" },
        },
        required: ["emoji"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "mover_card_kanban",
      description: "Move o card do lead no kanban para uma coluna especifica",
      parameters: {
        type: "object",
        properties: {
          nome_coluna: { type: "string", description: "Nome da coluna destino (ex: Em Atendimento, Agendado, Finalizado)" },
        },
        required: ["nome_coluna"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "gerar_resumo_conversa",
      description: "Gera um resumo da conversa e salva no card do kanban",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
];

// Execute tool calls
async function executeTool(
  toolName: string,
  args: Record<string, string>,
  context: { conversationId: string; contactId: string; phone: string; name: string; messageId: string }
): Promise<string> {
  const settings = await getSettings();

  switch (toolName) {
    case "buscar_janelas_disponiveis": {
      const slots = await findAvailableSlots(
        args.id_agenda,
        args.periodo_inicio,
        args.periodo_fim,
        settings.appointmentDurationMinutes
      );
      if (slots.length === 0) return "Nenhum horario disponivel no periodo solicitado.";
      return JSON.stringify(slots);
    }

    case "criar_agendamento": {
      const durationMs = settings.appointmentDurationMinutes * 60000;
      const startTime = args.evento_inicio;
      const endTime = new Date(new Date(startTime).getTime() + durationMs).toISOString();
      const event = await createEvent(
        args.id_agenda,
        args.titulo,
        args.descricao,
        startTime,
        endTime
      );
      if (event.error) return `Erro ao criar agendamento: ${event.error.message}`;
      return JSON.stringify({
        id: event.id,
        link_meet: event.hangoutLink || "",
        inicio: event.start?.dateTime,
        fim: event.end?.dateTime,
      });
    }

    case "desmarcar_agendamento": {
      await deleteEvent(args.id_agenda, args.id_evento);
      return "Agendamento cancelado com sucesso.";
    }

    case "escalar_humano": {
      await addConversationLabels(context.conversationId, ["agente-off"]);
      await toggleAI(context.conversationId, false);
      await updateConversationStatus(context.conversationId, "PENDING");

      // Send alert to configured conversations
      for (const alertId of settings.alertConversationIds) {
        await createMessage(
          alertId,
          `*Escalacao humana*\n\n*Paciente:* ${context.name}\n*Telefone:* ${context.phone}\n*Resumo:* ${args.resumo}`,
          "SYSTEM",
          { dispatchToChannel: true }
        );
      }
      return "Atendimento transferido para um humano. O agente foi desativado nesta conversa.";
    }

    case "criar_cobranca": {
      // Use payment provider factory
      const { getPaymentProvider } = await import("@/lib/payments");
      const provider = await getPaymentProvider();

      let customer = await provider.findCustomer(args.cpf);
      if (!customer) {
        customer = await provider.createCustomer(args.nome, args.cpf, context.phone);
      }
      if (customer.id) {
        await updateContact(context.contactId, {
          customAttributes: { payment_customer_id: customer.id },
        });
      }
      const payment = await provider.createPayment(
        customer.id,
        settings.paymentAmount,
        args.vencimento
      );
      if (payment.id) {
        await updateContact(context.contactId, {
          customAttributes: {
            payment_id: payment.id,
            payment_status: payment.status,
          },
        });
      }
      const paymentLink = await provider.getPaymentLink(payment.id);
      return JSON.stringify({
        valor: payment.amount,
        vencimento: payment.dueDate,
        url_pagamento: paymentLink,
        status: payment.status,
      });
    }

    case "reagir_mensagem": {
      await addReaction(context.messageId, args.emoji, "BOT");
      return "Reacao adicionada.";
    }

    case "mover_card_kanban": {
      const column = await prisma.kanbanColumn.findFirst({
        where: { title: { equals: args.nome_coluna, mode: "insensitive" } },
      });
      if (!column) return `Coluna "${args.nome_coluna}" nao encontrada.`;

      const card = await prisma.kanbanCard.findFirst({
        where: { conversationId: context.conversationId },
      });

      if (card) {
        await prisma.kanbanCard.update({
          where: { id: card.id },
          data: { columnId: column.id },
        });
        return `Card movido para "${column.title}".`;
      } else {
        await prisma.kanbanCard.create({
          data: {
            columnId: column.id,
            conversationId: context.conversationId,
            order: 0,
          },
        });
        return `Card criado na coluna "${column.title}".`;
      }
    }

    case "gerar_resumo_conversa": {
      const messages = await prisma.messageHistory.findMany({
        where: { sessionId: context.conversationId },
        orderBy: { createdAt: "desc" },
        take: 20,
      });

      const historyText = messages
        .reverse()
        .map((m) => {
          const msg = m.message as { role: string; content: string };
          return `${msg.role}: ${msg.content}`;
        })
        .join("\n");

      const openai = await getOpenAIClient();
      const summary = await openai.chat.completions.create({
        model: settings.auxiliaryModel,
        messages: [
          { role: "system", content: "Resuma esta conversa em 2-3 linhas curtas. Foque em: o que o paciente precisa, status atual, proximos passos." },
          { role: "user", content: historyText },
        ],
      });

      const summaryText = summary.choices[0].message.content || "";

      // Save to kanban card
      const card = await prisma.kanbanCard.findFirst({
        where: { conversationId: context.conversationId },
      });
      if (card) {
        await prisma.kanbanCard.update({
          where: { id: card.id },
          data: { summary: summaryText },
        });
      }

      return `Resumo gerado: ${summaryText}`;
    }

    default:
      return `Ferramenta desconhecida: ${toolName}`;
  }
}

// Load conversation history from database
async function loadHistory(sessionId: string, limit: number): Promise<OpenAI.Chat.Completions.ChatCompletionMessageParam[]> {
  const rows = await prisma.messageHistory.findMany({
    where: { sessionId },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  return rows.map((r) => r.message as unknown as OpenAI.Chat.Completions.ChatCompletionMessageParam);
}

// Save message to history
async function saveToHistory(sessionId: string, message: OpenAI.Chat.Completions.ChatCompletionMessageParam) {
  await prisma.messageHistory.create({
    data: { sessionId, message: message as object },
  });
}

// Main AI processing function
export async function processMessage(params: {
  sessionId: string;
  conversationId: string;
  contactId: string;
  messageId: string;
  phone: string;
  name: string;
  message: string;
  isAudio: boolean;
}): Promise<string> {
  const settings = await getSettings();
  const openai = await getOpenAIClient();

  // Build system prompt with variables
  const now = new Date();
  const systemPrompt = settings.systemPrompt
    .replace(/{nome}/g, params.name)
    .replace(/{telefone}/g, params.phone)
    .replace(/{data_atual}/g, now.toLocaleDateString("pt-BR"))
    .replace(/{hora_atual}/g, now.toLocaleTimeString("pt-BR"));

  // Load history
  const history = await loadHistory(params.sessionId, settings.memoryContextWindow);

  // Build messages
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
    ...history,
    { role: "user", content: params.message },
  ];

  // Save user message
  await saveToHistory(params.sessionId, { role: "user", content: params.message });

  const context = {
    conversationId: params.conversationId,
    contactId: params.contactId,
    phone: params.phone,
    name: params.name,
    messageId: params.messageId,
  };

  // Run agent loop
  let response = await openai.chat.completions.create({
    model: settings.mainModel,
    messages,
    tools: TOOLS,
    tool_choice: "auto",
  });

  let assistantMessage = response.choices[0].message;

  // Tool call loop
  while (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
    messages.push(assistantMessage);

    for (const toolCall of assistantMessage.tool_calls) {
      if (toolCall.type !== "function") continue;
      const args = JSON.parse(toolCall.function.arguments);
      const result = await executeTool(toolCall.function.name, args, context);

      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: result,
      });
    }

    response = await openai.chat.completions.create({
      model: settings.mainModel,
      messages,
      tools: TOOLS,
      tool_choice: "auto",
    });

    assistantMessage = response.choices[0].message;
  }

  const output = assistantMessage.content || "";

  // Save assistant message
  await saveToHistory(params.sessionId, { role: "assistant", content: output });

  return output;
}

// Transcribe audio using Whisper
export async function transcribeAudio(audioUrl: string): Promise<string> {
  const openai = await getOpenAIClient();

  const audioResponse = await fetch(audioUrl);
  const audioBuffer = await audioResponse.arrayBuffer();
  const file = new File([audioBuffer], "audio.ogg", { type: "audio/ogg" });

  const transcription = await openai.audio.transcriptions.create({
    model: "whisper-1",
    file,
  });

  return transcription.text;
}

// Text-to-speech via ElevenLabs
export async function textToSpeech(text: string): Promise<Buffer | null> {
  const settings = await getSettings();
  if (!settings.audioResponseEnabled || !settings.elevenLabsVoiceId) return null;

  const cred = await getCredential("elevenlabs");
  if (!cred?.apiKey) return null;

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${settings.elevenLabsVoiceId}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": cred.apiKey,
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      }),
    }
  );

  if (!res.ok) return null;
  const arrayBuf = await res.arrayBuffer();
  return Buffer.from(arrayBuf);
}

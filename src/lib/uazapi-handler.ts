import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  findOrCreateContact,
  findOrCreateConversation,
  createMessage,
  sendSplitMessages,
} from "@/lib/messaging";
import { processMessage } from "@/lib/ai-engine";
import { getSettings } from "@/lib/settings-server";

// UazAPI webhook payload (messages event)
// Refs: https://docs.uazapi.com
interface UazApiPayload {
  // Identificadores
  messageid?: string;
  chatid?: string;         // Ex: "5511999999999@s.whatsapp.net"
  sender?: string;
  senderName?: string;

  // Flags
  fromMe?: boolean;
  isGroup?: boolean;

  // Tipo e conteúdo
  messageType?: string;    // "text", "image", "audio", "video", "document", etc.
  text?: string;           // conteúdo da mensagem de texto

  // Metadados
  messageTimestamp?: number;
  source?: string;

  // Campos extras que podem vir no payload
  number?: string;
  body?: string;           // alguns providers usam "body" em vez de "text"
}

function extractPhone(chatid: string): string {
  // chatid: "5511999999999@s.whatsapp.net" ou "5511999999999"
  return chatid.replace(/@.*$/, "").replace(/\D/g, "");
}

export async function handleUazapiMessage(body: Record<string, unknown>): Promise<NextResponse> {
  const payload = body as UazApiPayload;

  // Ignorar mensagens enviadas por nós ou de grupos
  if (payload.fromMe) return NextResponse.json({ ok: true });
  if (payload.isGroup) return NextResponse.json({ ok: true });

  // Extrair telefone do chatid ou number
  const rawPhone = payload.chatid || payload.number || payload.sender || "";
  const phone = extractPhone(String(rawPhone));
  if (!phone) return NextResponse.json({ ok: true });

  // Extrair texto
  const text = payload.text || payload.body || "";
  const externalId = payload.messageid;
  const name = payload.senderName || phone;

  if (!text) return NextResponse.json({ ok: true });

  // Buscar inbox WHATSAPP_UAZAPI ativa
  // Tenta encontrar pelo número conectado se disponível no futuro
  const inbox = await prisma.inbox.findFirst({
    where: { channelType: "WHATSAPP_UAZAPI", isActive: true },
  });

  if (!inbox) {
    console.warn("[uazapi] Nenhum inbox WHATSAPP_UAZAPI ativo encontrado");
    return NextResponse.json({ error: "No UAZAPI inbox" }, { status: 404 });
  }

  // Dedup por externalId
  if (externalId) {
    const existing = await prisma.message.findFirst({ where: { externalId } });
    if (existing) return NextResponse.json({ ok: true });
  }

  const contact = await findOrCreateContact(phone, name);
  const conversation = await findOrCreateConversation(contact.id, inbox.id);

  await createMessage(conversation.id, text, "CONTACT", {
    externalId,
    dispatchToChannel: false,
  });

  if (!conversation.aiEnabled) return NextResponse.json({ ok: true });

  const sessionId = `uazapi_${conversation.id}`;
  const status = await prisma.conversationStatus.findUnique({ where: { sessionId } });
  if (status?.locked) return NextResponse.json({ ok: true });

  await prisma.conversationStatus.upsert({
    where: { sessionId },
    update: { locked: true },
    create: { sessionId, locked: true },
  });

  try {
    const settings = await getSettings();
    const aiResponse = await processMessage({
      sessionId,
      conversationId: conversation.id,
      contactId: contact.id,
      messageId: externalId || "",
      phone,
      name,
      message: text,
      isAudio: false,
    });

    if (aiResponse) {
      await sendSplitMessages(conversation.id, aiResponse, settings.typingSpeedWpm ?? 40);
    }
  } finally {
    await prisma.conversationStatus.update({
      where: { sessionId },
      data: { locked: false },
    });
  }

  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSettings, getCredential } from "@/lib/settings-server";
import { createMessage } from "@/lib/messaging";
import OpenAI from "openai";

export const maxDuration = 60;

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getSettings();
  const cutoff = new Date(Date.now() - settings.followupDelayHours * 60 * 60 * 1000);

  const leads = await prisma.conversationStatus.findMany({
    where: {
      awaitingFollowup: true,
      followupCount: { lt: settings.maxFollowups },
      updatedAt: { lt: cutoff },
    },
  });

  let followupsSent = 0;

  for (const lead of leads) {
    const sessionId = lead.sessionId;
    // sessionId is the conversation ID directly now
    const conversationId = sessionId;

    // Check conversation exists and is valid
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) continue;

    const history = await prisma.messageHistory.findMany({
      where: { sessionId },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    if (history.length === 0) continue;

    const followupText = await generateFollowup(history, lead.followupCount);

    // Send via internal messaging (dispatches to channel)
    await createMessage(conversationId, followupText, "BOT");

    await prisma.messageHistory.create({
      data: {
        sessionId,
        message: { role: "assistant", content: followupText },
      },
    });

    await prisma.conversationStatus.update({
      where: { sessionId },
      data: { followupCount: lead.followupCount + 1 },
    });

    followupsSent++;
  }

  await prisma.conversationStatus.updateMany({
    where: {
      awaitingFollowup: true,
      followupCount: { gte: settings.maxFollowups },
    },
    data: { awaitingFollowup: false },
  });

  return NextResponse.json({ ok: true, followupsSent });
}

async function generateFollowup(
  history: { message: unknown }[],
  followupNumber: number
): Promise<string> {
  try {
    const cred = await getCredential("openai");
    if (!cred?.apiKey) throw new Error("No OpenAI key");

    const settings = await getSettings();
    const openai = new OpenAI({ apiKey: cred.apiKey });

    const historyText = history
      .reverse()
      .map((h) => {
        const msg = h.message as { role: string; content: string };
        return `${msg.role}: ${msg.content}`;
      })
      .join("\n");

    const response = await openai.chat.completions.create({
      model: settings.auxiliaryModel,
      messages: [
        {
          role: "system",
          content: `Voce e uma secretaria virtual. Gere uma mensagem curta de follow-up para um lead que nao respondeu.
Esta e a tentativa ${followupNumber + 1} de follow-up. Seja gentil e nao insistente.`,
        },
        {
          role: "user",
          content: `Historico da conversa:\n${historyText}\n\nGere o follow-up:`,
        },
      ],
    });

    return response.choices[0].message.content || "Ola! Gostaria de retomar nossa conversa. Posso ajudar em algo?";
  } catch {
    return "Ola! Vi que nossa conversa ficou em aberto. Posso ajudar com mais alguma coisa?";
  }
}

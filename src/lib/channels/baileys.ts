import type { ChannelAdapter } from "./types";

function toJid(phone: string): string {
  const clean = phone.replace(/\D/g, "");
  return `${clean}@s.whatsapp.net`;
}

export const baileysAdapter: ChannelAdapter = {
  async sendText(to, text, config) {
    const { apiUrl, phoneNumber, apiKey } = config as {
      apiUrl: string;
      phoneNumber: string;
      apiKey: string;
    };

    const res = await fetch(
      `${apiUrl}/connections/${encodeURIComponent(phoneNumber)}/send-message`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({
          jid: toJid(to),
          messageContent: { text },
        }),
      }
    );

    const data = await res.json();
    return { externalId: data?.messageKey?.id };
  },

  async sendMedia(to, mediaBuffer, mimeType, caption, config) {
    const { apiUrl, phoneNumber, apiKey } = config as {
      apiUrl: string;
      phoneNumber: string;
      apiKey: string;
    };

    const base64 = Buffer.from(mediaBuffer).toString("base64");

    let messageContent: Record<string, unknown>;

    if (mimeType.startsWith("image/")) {
      messageContent = {
        image: { base64 },
        mimetype: mimeType,
        caption,
      };
    } else if (mimeType.startsWith("audio/")) {
      messageContent = {
        audio: { base64 },
        mimetype: mimeType,
        ptt: true,
      };
    } else if (mimeType.startsWith("video/")) {
      messageContent = {
        video: { base64 },
        mimetype: mimeType,
        caption,
      };
    } else {
      messageContent = {
        document: { base64 },
        mimetype: mimeType,
        fileName: caption || "file",
      };
    }

    const res = await fetch(
      `${apiUrl}/connections/${encodeURIComponent(phoneNumber)}/send-message`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({
          jid: toJid(to),
          messageContent,
        }),
      }
    );

    const data = await res.json();
    return { externalId: data?.messageKey?.id };
  },

  async sendTyping(to, on, config) {
    const { apiUrl, phoneNumber, apiKey } = config as {
      apiUrl: string;
      phoneNumber: string;
      apiKey: string;
    };

    await fetch(
      `${apiUrl}/connections/${encodeURIComponent(phoneNumber)}/presence`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({
          jid: toJid(to),
          type: on ? "composing" : "paused",
        }),
      }
    ).catch(() => {});
  },
};

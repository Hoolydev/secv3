import type { ChannelAdapter } from "./types";

export const instagramAdapter: ChannelAdapter = {
  async sendText(to, text, config) {
    const { accessToken } = config as { accessToken: string };

    const res = await fetch(
      `https://graph.facebook.com/v19.0/me/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          recipient: { id: to },
          message: { text },
        }),
      }
    );

    const data = await res.json();
    return { externalId: data?.message_id };
  },

  async sendMedia(to, _mediaBuffer, mimeType, caption, config) {
    const { accessToken } = config as { accessToken: string };

    // Instagram only supports text and media URLs, not raw uploads via Send API
    // For now, send caption as text fallback
    const text = caption || `[${mimeType} enviado]`;

    const res = await fetch(
      `https://graph.facebook.com/v19.0/me/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          recipient: { id: to },
          message: { text },
        }),
      }
    );

    const data = await res.json();
    return { externalId: data?.message_id };
  },

  async sendTyping(to, on, config) {
    if (!on) return;
    const { accessToken } = config as { accessToken: string };

    await fetch(`https://graph.facebook.com/v19.0/me/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        recipient: { id: to },
        sender_action: "typing_on",
      }),
    }).catch(() => {});
  },
};

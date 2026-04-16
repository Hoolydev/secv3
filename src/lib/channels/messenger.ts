import type { ChannelAdapter } from "./types";

export const messengerAdapter: ChannelAdapter = {
  async sendText(to, text, config) {
    const { accessToken, pageId } = config as {
      accessToken: string;
      pageId: string;
    };

    const res = await fetch(
      `https://graph.facebook.com/v19.0/${pageId}/messages`,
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
    const { accessToken, pageId } = config as {
      accessToken: string;
      pageId: string;
    };

    const text = caption || `[${mimeType} enviado]`;

    const res = await fetch(
      `https://graph.facebook.com/v19.0/${pageId}/messages`,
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
    const { accessToken, pageId } = config as {
      accessToken: string;
      pageId: string;
    };

    await fetch(`https://graph.facebook.com/v19.0/${pageId}/messages`, {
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

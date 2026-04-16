import type { ChannelAdapter } from "./types";

// UazAPI — https://free.uazapi.com
// Docs: https://docs.uazapi.com
// Auth: header "token: {instanceToken}"
// Config fields: serverUrl (default: https://free.uazapi.com), instanceToken
export const uazapiAdapter: ChannelAdapter = {
  async sendText(to, text, config) {
    const {
      serverUrl = "https://free.uazapi.com",
      instanceToken,
    } = config as { serverUrl?: string; instanceToken: string };

    const phone = to.replace(/\D/g, "");

    const res = await fetch(`${serverUrl}/send/text`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        token: instanceToken,
      },
      body: JSON.stringify({ number: phone, text }),
    });

    const data = await res.json() as { messageid?: string; id?: string };
    return { externalId: data?.messageid || data?.id };
  },

  async sendMedia(to, mediaBuffer, mimeType, caption, config) {
    const {
      serverUrl = "https://free.uazapi.com",
      instanceToken,
    } = config as { serverUrl?: string; instanceToken: string };

    const phone = to.replace(/\D/g, "");
    const base64 = Buffer.from(mediaBuffer).toString("base64");
    const dataUrl = `data:${mimeType};base64,${base64}`;

    let endpoint: string;
    let body: Record<string, unknown>;

    if (mimeType.startsWith("image/")) {
      endpoint = "send/image";
      body = { number: phone, image: dataUrl, caption };
    } else if (mimeType.startsWith("audio/")) {
      endpoint = "send/audio";
      body = { number: phone, audio: dataUrl };
    } else if (mimeType.startsWith("video/")) {
      endpoint = "send/video";
      body = { number: phone, video: dataUrl, caption };
    } else {
      endpoint = "send/document";
      body = { number: phone, document: dataUrl, caption: caption || "file" };
    }

    const res = await fetch(`${serverUrl}/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        token: instanceToken,
      },
      body: JSON.stringify(body),
    });

    const data = await res.json() as { messageid?: string; id?: string };
    return { externalId: data?.messageid || data?.id };
  },

  async sendTyping(to, on, config) {
    const {
      serverUrl = "https://free.uazapi.com",
      instanceToken,
    } = config as { serverUrl?: string; instanceToken: string };

    const phone = to.replace(/\D/g, "");

    // UazAPI: use delay param on send/text for typing simulation
    // There's no dedicated typing endpoint — use presence if available
    await fetch(`${serverUrl}/send/presence`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        token: instanceToken,
      },
      body: JSON.stringify({
        number: phone,
        presence: on ? "composing" : "paused",
      }),
    }).catch(() => {});
  },
};

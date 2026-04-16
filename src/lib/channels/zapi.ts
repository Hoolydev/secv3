import type { ChannelAdapter } from "./types";

// Z-API: https://developer.z-api.io
// Config fields: instanceId, token, clientToken (optional security token)
export const zapiAdapter: ChannelAdapter = {
  async sendText(to, text, config) {
    const { instanceId, token, clientToken } = config as {
      instanceId: string;
      token: string;
      clientToken?: string;
    };

    const phone = to.replace(/\D/g, "");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (clientToken) headers["Client-Token"] = clientToken;

    const res = await fetch(
      `https://api.z-api.io/instances/${instanceId}/token/${token}/send-text`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ phone, message: text }),
      }
    );

    const data = await res.json() as { zaapId?: string; messageId?: string };
    return { externalId: data?.zaapId || data?.messageId };
  },

  async sendMedia(to, mediaBuffer, mimeType, caption, config) {
    const { instanceId, token, clientToken } = config as {
      instanceId: string;
      token: string;
      clientToken?: string;
    };

    const phone = to.replace(/\D/g, "");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (clientToken) headers["Client-Token"] = clientToken;

    const base64 = Buffer.from(mediaBuffer).toString("base64");
    const dataUrl = `data:${mimeType};base64,${base64}`;

    let endpoint: string;
    let body: Record<string, unknown>;

    if (mimeType.startsWith("image/")) {
      endpoint = "send-image";
      body = { phone, image: dataUrl, caption };
    } else if (mimeType.startsWith("audio/")) {
      endpoint = "send-audio";
      body = { phone, audio: dataUrl };
    } else if (mimeType.startsWith("video/")) {
      endpoint = "send-video";
      body = { phone, video: dataUrl, caption };
    } else {
      endpoint = "send-document";
      body = { phone, document: dataUrl, fileName: caption || "file", extension: mimeType.split("/")[1] };
    }

    const res = await fetch(
      `https://api.z-api.io/instances/${instanceId}/token/${token}/${endpoint}`,
      { method: "POST", headers, body: JSON.stringify(body) }
    );

    const data = await res.json() as { zaapId?: string };
    return { externalId: data?.zaapId };
  },

  async sendTyping(to, on, config) {
    const { instanceId, token, clientToken } = config as {
      instanceId: string;
      token: string;
      clientToken?: string;
    };

    const phone = to.replace(/\D/g, "");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (clientToken) headers["Client-Token"] = clientToken;

    await fetch(
      `https://api.z-api.io/instances/${instanceId}/token/${token}/set-chat-presence`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ phone, presence: on ? "composing" : "paused" }),
      }
    ).catch(() => {});
  },
};

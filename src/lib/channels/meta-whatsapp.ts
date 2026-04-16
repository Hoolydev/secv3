import type { ChannelAdapter } from "./types";

// Meta WhatsApp Business Cloud API
// Config fields: phoneNumberId, accessToken, version (optional, default v19.0)
export const metaWhatsappAdapter: ChannelAdapter = {
  async sendText(to, text, config) {
    const { phoneNumberId, accessToken, version = "v19.0" } = config as {
      phoneNumberId: string;
      accessToken: string;
      version?: string;
    };

    const phone = to.replace(/\D/g, "");

    const res = await fetch(
      `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: phone,
          type: "text",
          text: { preview_url: false, body: text },
        }),
      }
    );

    const data = await res.json() as { messages?: { id: string }[] };
    return { externalId: data?.messages?.[0]?.id };
  },

  async sendMedia(to, mediaBuffer, mimeType, caption, config) {
    const { phoneNumberId, accessToken, version = "v19.0" } = config as {
      phoneNumberId: string;
      accessToken: string;
      version?: string;
    };

    const phone = to.replace(/\D/g, "");

    // Step 1: upload media
    const formData = new FormData();
    formData.append("file", new Blob([mediaBuffer as BlobPart], { type: mimeType }));
    formData.append("type", mimeType);
    formData.append("messaging_product", "whatsapp");

    const uploadRes = await fetch(
      `https://graph.facebook.com/${version}/${phoneNumberId}/media`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      }
    );
    const uploadData = await uploadRes.json() as { id?: string };
    const mediaId = uploadData?.id;
    if (!mediaId) return {};

    // Step 2: send message with media ID
    let type: string;
    if (mimeType.startsWith("image/")) type = "image";
    else if (mimeType.startsWith("audio/")) type = "audio";
    else if (mimeType.startsWith("video/")) type = "video";
    else type = "document";

    const res = await fetch(
      `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: phone,
          type,
          [type]: { id: mediaId, caption: caption || undefined },
        }),
      }
    );

    const data = await res.json() as { messages?: { id: string }[] };
    return { externalId: data?.messages?.[0]?.id };
  },

  async sendTyping() {
    // Meta WhatsApp Cloud API does not support typing indicators via REST
  },
};

import type { ChannelType } from "@/generated/prisma/client";
import type { ChannelAdapter } from "./types";
import { baileysAdapter } from "./baileys";
import { zapiAdapter } from "./zapi";
import { uazapiAdapter } from "./uazapi";
import { metaWhatsappAdapter } from "./meta-whatsapp";
import { instagramAdapter } from "./instagram";
import { messengerAdapter } from "./messenger";

const adapters: Record<string, ChannelAdapter> = {
  WHATSAPP_BAILEYS: baileysAdapter,
  WHATSAPP_ZAPI: zapiAdapter,
  WHATSAPP_UAZAPI: uazapiAdapter,
  WHATSAPP_META: metaWhatsappAdapter,
  INSTAGRAM: instagramAdapter,
  MESSENGER: messengerAdapter,
};

export function getAdapter(channelType: ChannelType): ChannelAdapter | null {
  return adapters[channelType] || null;
}

export type { ChannelAdapter } from "./types";

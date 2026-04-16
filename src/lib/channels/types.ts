export interface ChannelAdapter {
  sendText(
    to: string,
    text: string,
    config: Record<string, unknown>
  ): Promise<{ externalId?: string }>;

  sendMedia(
    to: string,
    mediaBuffer: Uint8Array,
    mimeType: string,
    caption: string | undefined,
    config: Record<string, unknown>
  ): Promise<{ externalId?: string }>;

  sendTyping(
    to: string,
    on: boolean,
    config: Record<string, unknown>
  ): Promise<void>;
}

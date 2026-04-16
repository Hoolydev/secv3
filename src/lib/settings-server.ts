import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import { DEFAULT_SETTINGS, type AppSettings } from "@/types/settings";

export async function getSettings(): Promise<AppSettings> {
  const row = await prisma.settings.findUnique({ where: { id: "default" } });
  return row ? { ...DEFAULT_SETTINGS, ...(row.data as object) } : DEFAULT_SETTINGS;
}

export async function getCredential(service: string): Promise<Record<string, string> | null> {
  const row = await prisma.credential.findUnique({ where: { service } });
  if (!row) return null;
  return JSON.parse(decrypt(row.config as string));
}

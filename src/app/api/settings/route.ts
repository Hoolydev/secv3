import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_SETTINGS, type AppSettings } from "@/types/settings";

export async function GET() {
  const row = await prisma.settings.findUnique({ where: { id: "default" } });
  const settings = row ? { ...DEFAULT_SETTINGS, ...(row.data as object) } : DEFAULT_SETTINGS;
  return NextResponse.json(settings);
}

export async function PUT(request: Request) {
  const body = (await request.json()) as Partial<AppSettings>;

  const existing = await prisma.settings.findUnique({ where: { id: "default" } });
  const current = existing ? (existing.data as object) : {};
  const merged = { ...current, ...body };

  const row = await prisma.settings.upsert({
    where: { id: "default" },
    update: { data: JSON.parse(JSON.stringify(merged)) },
    create: { id: "default", data: JSON.parse(JSON.stringify(merged)) },
  });

  return NextResponse.json({ ...DEFAULT_SETTINGS, ...(row.data as object) });
}

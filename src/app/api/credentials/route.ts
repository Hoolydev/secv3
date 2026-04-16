import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encrypt, decrypt } from "@/lib/crypto";

export async function GET() {
  const credentials = await prisma.credential.findMany();
  const masked = credentials.map((c) => {
    const config = JSON.parse(decrypt(c.config as string));
    const maskedConfig: Record<string, string> = {};
    for (const [key, value] of Object.entries(config)) {
      const val = value as string;
      maskedConfig[key] = val.length > 8 ? val.slice(0, 4) + "****" + val.slice(-4) : "****";
    }
    return { id: c.id, service: c.service, config: maskedConfig, updatedAt: c.updatedAt };
  });
  return NextResponse.json(masked);
}

export async function PUT(request: Request) {
  const { service, config } = (await request.json()) as {
    service: string;
    config: Record<string, string>;
  };

  if (!service || !config) {
    return NextResponse.json({ error: "service and config required" }, { status: 400 });
  }

  const encrypted = encrypt(JSON.stringify(config));

  const credential = await prisma.credential.upsert({
    where: { service },
    update: { config: encrypted },
    create: { service, config: encrypted },
  });

  return NextResponse.json({ id: credential.id, service: credential.service, updatedAt: credential.updatedAt });
}

export async function DELETE(request: Request) {
  const { service } = (await request.json()) as { service: string };
  await prisma.credential.delete({ where: { service } });
  return NextResponse.json({ ok: true });
}

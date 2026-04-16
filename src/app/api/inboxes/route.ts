import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { ChannelType } from "@/generated/prisma/client";

export async function GET() {
  const inboxes = await prisma.inbox.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(inboxes);
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    name: string;
    channelType: ChannelType;
    config?: Record<string, unknown>;
  };

  if (!body.name || !body.channelType) {
    return NextResponse.json(
      { error: "name and channelType are required" },
      { status: 400 }
    );
  }

  const inbox = await prisma.inbox.create({
    data: {
      name: body.name,
      channelType: body.channelType,
      config: body.config ? JSON.parse(JSON.stringify(body.config)) : {},
    },
  });

  return NextResponse.json(inbox, { status: 201 });
}

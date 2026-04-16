import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { labels } = body as { labels: string[] };

  if (!Array.isArray(labels)) {
    return NextResponse.json(
      { error: "labels must be an array of label titles" },
      { status: 400 }
    );
  }

  // Delete all existing labels for this conversation
  await prisma.conversationLabel.deleteMany({
    where: { conversationId: id },
  });

  // Create new label associations
  for (const title of labels) {
    const label = await prisma.label.upsert({
      where: { title },
      update: {},
      create: { title },
    });

    await prisma.conversationLabel.create({
      data: { conversationId: id, labelId: label.id },
    });
  }

  // Return updated labels
  const conversationLabels = await prisma.conversationLabel.findMany({
    where: { conversationId: id },
    include: { label: true },
  });

  return NextResponse.json(conversationLabels.map((cl) => cl.label));
}

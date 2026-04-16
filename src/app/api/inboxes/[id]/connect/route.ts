import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { apiUrl, phone, apiKey } = await request.json() as {
    apiUrl: string;
    phone: string;
    apiKey?: string;
  };

  if (!apiUrl || !phone) {
    return NextResponse.json({ error: "apiUrl e phone são obrigatórios" }, { status: 400 });
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers["x-api-key"] = apiKey;

  try {
    // Try to get existing connection status first
    const statusRes = await fetch(`${apiUrl}/connections/${phone}`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });

    if (statusRes.ok) {
      const statusData = await statusRes.json() as {
        state?: string;
        status?: string;
        qrcode?: string;
        qr?: string;
      };

      const isConnected =
        statusData.state === "open" ||
        statusData.status === "connected" ||
        statusData.state === "connected";

      if (isConnected) {
        // Mark inbox as active
        await prisma.inbox.update({ where: { id }, data: { isActive: true } });
        return NextResponse.json({ status: "connected" });
      }

      // Has QR code?
      const qrCode = statusData.qrcode || statusData.qr;
      if (qrCode) {
        return NextResponse.json({
          status: "qr",
          qrCode: qrCode.startsWith("data:") ? qrCode : `data:image/png;base64,${qrCode}`,
        });
      }
    }

    // No connection yet — create one
    const startRes = await fetch(`${apiUrl}/connections`, {
      method: "POST",
      headers,
      body: JSON.stringify({ phone }),
      signal: AbortSignal.timeout(10000),
    });

    if (!startRes.ok) {
      // Try alternative endpoint format
      const altRes = await fetch(`${apiUrl}/connections/${phone}/start`, {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(10000),
      });

      if (!altRes.ok) {
        return NextResponse.json({
          error: `Baileys API retornou erro: ${altRes.status}`,
        }, { status: 502 });
      }

      const altData = await altRes.json() as { qrcode?: string; qr?: string; state?: string };
      if (altData.state === "open") {
        await prisma.inbox.update({ where: { id }, data: { isActive: true } });
        return NextResponse.json({ status: "connected" });
      }
      const qr = altData.qrcode || altData.qr;
      return NextResponse.json({
        status: "qr",
        qrCode: qr ? (qr.startsWith("data:") ? qr : `data:image/png;base64,${qr}`) : null,
      });
    }

    const startData = await startRes.json() as {
      qrcode?: string;
      qr?: string;
      state?: string;
      status?: string;
    };

    const isConnected =
      startData.state === "open" ||
      startData.status === "connected";

    if (isConnected) {
      await prisma.inbox.update({ where: { id }, data: { isActive: true } });
      return NextResponse.json({ status: "connected" });
    }

    const qrCode = startData.qrcode || startData.qr;
    return NextResponse.json({
      status: "qr",
      qrCode: qrCode
        ? qrCode.startsWith("data:") ? qrCode : `data:image/png;base64,${qrCode}`
        : null,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro desconhecido";
    const isTimeout = msg.includes("timeout") || msg.includes("TimeoutError");
    return NextResponse.json({
      error: isTimeout
        ? "Timeout ao conectar à Baileys API. Verifique se ela está rodando."
        : `Não foi possível conectar à Baileys API em ${apiUrl}. Verifique se ela está rodando.`,
    }, { status: 502 });
  }
}

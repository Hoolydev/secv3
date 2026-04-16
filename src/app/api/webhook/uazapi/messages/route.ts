import { handleUazapiMessage } from "@/lib/uazapi-handler";

export const maxDuration = 60;

// Handler para quando addUrlEvents=true — UazAPI adiciona "/messages" na URL
export async function POST(request: Request) {
  const body = await request.json() as Record<string, unknown>;
  return handleUazapiMessage(body);
}

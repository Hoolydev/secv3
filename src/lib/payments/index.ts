import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import { getSettings } from "@/lib/settings-server";
import type { PaymentProvider } from "./types";
import type { PaymentProviderType } from "@/generated/prisma/client";
import { createAsaasProvider } from "./asaas";
import { createStripeProvider } from "./stripe";
import { createMercadoPagoProvider } from "./mercado-pago";

export type { PaymentProvider, Customer, Payment } from "./types";

export async function getPaymentProvider(
  type?: PaymentProviderType
): Promise<PaymentProvider> {
  // If no type specified, find the first active provider
  const provider = type
    ? await prisma.paymentProvider.findFirst({ where: { provider: type, isActive: true } })
    : await prisma.paymentProvider.findFirst({ where: { isActive: true } });

  if (!provider) {
    // Fallback: try loading from old asaas credential
    const { getCredential } = await import("@/lib/settings-server");
    const cred = await getCredential("asaas");
    const settings = await getSettings();
    if (cred?.apiKey) {
      return createAsaasProvider({
        apiKey: cred.apiKey,
        environment: settings.asaasEnvironment,
      });
    }
    throw new Error("Nenhum provedor de pagamento configurado");
  }

  const config = JSON.parse(decrypt(provider.config));

  switch (provider.provider) {
    case "ASAAS": {
      const settings = await getSettings();
      return createAsaasProvider({
        apiKey: config.apiKey,
        environment: settings.asaasEnvironment,
      });
    }
    case "STRIPE":
      return createStripeProvider({ apiKey: config.apiKey });
    case "MERCADO_PAGO":
      return createMercadoPagoProvider({ accessToken: config.accessToken });
    default:
      throw new Error(`Provedor desconhecido: ${provider.provider}`);
  }
}

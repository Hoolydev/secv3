import type { PaymentProvider, Customer, Payment } from "./types";

export function createAsaasProvider(config: {
  apiKey: string;
  environment: "sandbox" | "production";
}): PaymentProvider {
  const baseUrl =
    config.environment === "production"
      ? "https://api.asaas.com/v3"
      : "https://sandbox.asaas.com/api/v3";

  async function asaasFetch(path: string, options: RequestInit = {}) {
    return fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        access_token: config.apiKey,
        ...options.headers,
      },
    });
  }

  return {
    async findCustomer(cpf: string): Promise<Customer | null> {
      const res = await asaasFetch(`/customers?cpfCnpj=${cpf}`);
      const data = await res.json();
      const c = data.data?.[0];
      if (!c) return null;
      return { id: c.id, name: c.name, identifier: c.cpfCnpj };
    },

    async createCustomer(name, cpf, phone): Promise<Customer> {
      const res = await asaasFetch("/customers", {
        method: "POST",
        body: JSON.stringify({ name, cpfCnpj: cpf, mobilePhone: phone }),
      });
      const c = await res.json();
      return { id: c.id, name: c.name, identifier: c.cpfCnpj };
    },

    async createPayment(customerId, amount, dueDate, description): Promise<Payment> {
      const res = await asaasFetch("/payments", {
        method: "POST",
        body: JSON.stringify({
          customer: customerId,
          billingType: "PIX",
          value: amount,
          dueDate,
          description: description || "Consulta",
        }),
      });
      const p = await res.json();
      return {
        id: p.id,
        status: p.status,
        amount: p.value,
        dueDate: p.dueDate,
        paymentUrl: p.invoiceUrl || p.bankSlipUrl,
      };
    },

    async getPayment(paymentId): Promise<Payment> {
      const res = await asaasFetch(`/payments/${paymentId}`);
      const p = await res.json();
      return {
        id: p.id,
        status: p.status,
        amount: p.value,
        dueDate: p.dueDate,
        paymentUrl: p.invoiceUrl,
      };
    },

    async getPaymentLink(paymentId): Promise<string> {
      const p = await this.getPayment(paymentId);
      return p.paymentUrl || "";
    },
  };
}

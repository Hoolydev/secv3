import type { PaymentProvider, Customer, Payment } from "./types";

export function createStripeProvider(config: {
  apiKey: string;
}): PaymentProvider {
  async function stripeFetch(path: string, options: RequestInit = {}) {
    return fetch(`https://api.stripe.com/v1${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        ...options.headers,
      },
    });
  }

  function toForm(data: Record<string, string>): string {
    return new URLSearchParams(data).toString();
  }

  return {
    async findCustomer(identifier: string): Promise<Customer | null> {
      const res = await stripeFetch(`/customers/search?query=metadata["cpf"]:"${identifier}"`);
      const data = await res.json();
      const c = data.data?.[0];
      if (!c) return null;
      return { id: c.id, name: c.name || "", identifier };
    },

    async createCustomer(name, identifier, phone): Promise<Customer> {
      const res = await stripeFetch("/customers", {
        method: "POST",
        body: toForm({
          name,
          phone,
          "metadata[cpf]": identifier,
        }),
      });
      const c = await res.json();
      return { id: c.id, name: c.name, identifier };
    },

    async createPayment(customerId, amount, _dueDate, description): Promise<Payment> {
      // Create a Checkout Session
      const res = await stripeFetch("/checkout/sessions", {
        method: "POST",
        body: toForm({
          customer: customerId,
          "line_items[0][price_data][currency]": "brl",
          "line_items[0][price_data][unit_amount]": String(Math.round(amount * 100)),
          "line_items[0][price_data][product_data][name]": description || "Consulta",
          "line_items[0][quantity]": "1",
          mode: "payment",
          success_url: "https://example.com/success",
          cancel_url: "https://example.com/cancel",
        }),
      });
      const session = await res.json();
      return {
        id: session.id,
        status: session.payment_status || "pending",
        amount,
        dueDate: _dueDate,
        paymentUrl: session.url,
      };
    },

    async getPayment(paymentId): Promise<Payment> {
      const res = await stripeFetch(`/checkout/sessions/${paymentId}`);
      const s = await res.json();
      return {
        id: s.id,
        status: s.payment_status || "unknown",
        amount: (s.amount_total || 0) / 100,
        dueDate: "",
        paymentUrl: s.url,
      };
    },

    async getPaymentLink(paymentId): Promise<string> {
      const p = await this.getPayment(paymentId);
      return p.paymentUrl || "";
    },
  };
}

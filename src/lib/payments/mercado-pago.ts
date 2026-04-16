import type { PaymentProvider, Customer, Payment } from "./types";

export function createMercadoPagoProvider(config: {
  accessToken: string;
}): PaymentProvider {
  async function mpFetch(path: string, options: RequestInit = {}) {
    return fetch(`https://api.mercadopago.com${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  }

  return {
    async findCustomer(identifier: string): Promise<Customer | null> {
      const res = await mpFetch(
        `/v1/customers/search?email=${encodeURIComponent(identifier)}`
      );
      const data = await res.json();
      const c = data.results?.[0];
      if (!c) return null;
      return { id: c.id, name: `${c.first_name || ""} ${c.last_name || ""}`.trim(), identifier };
    },

    async createCustomer(name, identifier, phone): Promise<Customer> {
      const [firstName, ...rest] = name.split(" ");
      const res = await mpFetch("/v1/customers", {
        method: "POST",
        body: JSON.stringify({
          email: identifier.includes("@") ? identifier : `${identifier}@temp.com`,
          first_name: firstName,
          last_name: rest.join(" ") || firstName,
          phone: { number: phone },
          identification: {
            type: "CPF",
            number: identifier,
          },
        }),
      });
      const c = await res.json();
      return { id: c.id, name, identifier };
    },

    async createPayment(_customerId, amount, dueDate, description): Promise<Payment> {
      // Create a Checkout Pro preference
      const res = await mpFetch("/checkout/preferences", {
        method: "POST",
        body: JSON.stringify({
          items: [
            {
              title: description || "Consulta",
              quantity: 1,
              currency_id: "BRL",
              unit_price: amount,
            },
          ],
          expires: true,
          expiration_date_to: new Date(dueDate + "T23:59:59-03:00").toISOString(),
        }),
      });
      const pref = await res.json();
      return {
        id: pref.id,
        status: "pending",
        amount,
        dueDate,
        paymentUrl: pref.init_point || pref.sandbox_init_point,
      };
    },

    async getPayment(paymentId): Promise<Payment> {
      const res = await mpFetch(`/checkout/preferences/${paymentId}`);
      const p = await res.json();
      return {
        id: p.id,
        status: "pending",
        amount: p.items?.[0]?.unit_price || 0,
        dueDate: "",
        paymentUrl: p.init_point,
      };
    },

    async getPaymentLink(paymentId): Promise<string> {
      const p = await this.getPayment(paymentId);
      return p.paymentUrl || "";
    },
  };
}

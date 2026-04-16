export interface Customer {
  id: string;
  name: string;
  identifier: string;
}

export interface Payment {
  id: string;
  status: string;
  amount: number;
  dueDate: string;
  paymentUrl?: string;
}

export interface PaymentProvider {
  findCustomer(identifier: string): Promise<Customer | null>;
  createCustomer(name: string, identifier: string, phone: string): Promise<Customer>;
  createPayment(customerId: string, amount: number, dueDate: string, description?: string): Promise<Payment>;
  getPayment(paymentId: string): Promise<Payment>;
  getPaymentLink(paymentId: string): Promise<string>;
}

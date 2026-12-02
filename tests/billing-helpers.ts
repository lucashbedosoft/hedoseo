import type { MercadoPagoClient, MpAuthorizedPayment, MpPayment, MpPreapproval } from "@/lib/billing/mercadopago";

/** Mercado Pago falso em memória: os testes mudam o estado e disparam webhooks. */
export function fakeMercadoPago() {
  const preapprovals = new Map<string, MpPreapproval>();
  const payments = new Map<string, MpPayment>();
  const authorized = new Map<string, MpAuthorizedPayment>();
  let seq = 1000;

  const client: MercadoPagoClient = {
    async createPreapproval(i) {
      const id = `pre_${++seq}`;
      const p: MpPreapproval = {
        id,
        status: "pending",
        init_point: `https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=${id}`,
        external_reference: i.externalReference,
        payer_email: i.payerEmail,
        next_payment_date: null,
        auto_recurring: { transaction_amount: i.amountBRL, currency_id: "BRL", frequency: i.frequencyMonths ?? 1, frequency_type: "months" },
      };
      preapprovals.set(id, p);
      return { ...p };
    },
    async getPreapproval(id) {
      const p = preapprovals.get(id);
      if (!p) throw new Error(`preapproval ${id} não existe`);
      return { ...p };
    },
    async cancelPreapproval(id) {
      const p = preapprovals.get(id)!;
      p.status = "cancelled";
      return { ...p };
    },
    async createPixPayment(i) {
      const id = ++seq;
      const p: MpPayment = {
        id,
        status: "pending",
        transaction_amount: i.amountBRL,
        currency_id: "BRL",
        payment_method_id: "pix",
        external_reference: i.externalReference,
        point_of_interaction: { transaction_data: { qr_code: "000201...", qr_code_base64: "iVBOR...", ticket_url: "https://mp/t" } },
      };
      payments.set(String(id), p);
      return { ...p };
    },
    async getPayment(id) {
      const p = payments.get(id);
      if (!p) throw new Error(`payment ${id} não existe`);
      return { ...p };
    },
    async getAuthorizedPayment(id) {
      const a = authorized.get(id);
      if (!a) throw new Error(`authorized_payment ${id} não existe`);
      return { ...a };
    },
  };
  return { client, preapprovals, payments, authorized, nextId: () => ++seq };
}

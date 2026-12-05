import type { MercadoPagoClient, MpAuthorizedPayment, MpPayment, MpPreapproval } from "@/lib/billing/mercadopago";

/** Mercado Pago falso em memória: os testes mudam o estado e disparam webhooks. */
export function fakeMercadoPago() {
  const preapprovals = new Map<string, MpPreapproval>();
  const payments = new Map<string, MpPayment>();
  const authorized = new Map<string, MpAuthorizedPayment>();
  let seq = 1000;

  const client: MercadoPagoClient = {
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
  /** Assinatura de cartão criada no Mercado Pago (o checkout antigo), ainda pendente. */
  function addPreapproval(externalReference: string): MpPreapproval {
    const p: MpPreapproval = { id: `pre_${++seq}`, status: "pending", external_reference: externalReference, next_payment_date: null };
    preapprovals.set(p.id, p);
    return p;
  }
  /** Pix criado no Mercado Pago, ainda pendente. */
  function addPixPayment(externalReference: string, amountBRL: number): MpPayment {
    const p: MpPayment = { id: ++seq, status: "pending", transaction_amount: amountBRL, currency_id: "BRL", payment_method_id: "pix", external_reference: externalReference };
    payments.set(String(p.id), p);
    return p;
  }
  return { client, preapprovals, payments, authorized, nextId: () => ++seq, addPreapproval, addPixPayment };
}

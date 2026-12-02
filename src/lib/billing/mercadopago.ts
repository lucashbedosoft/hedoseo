import { randomUUID } from "node:crypto";

/**
 * Cliente mínimo da API do Mercado Pago (só o que a assinatura usa), via fetch.
 * Sem SDK para manter o controle de idempotência e facilitar os testes (fetch injetável).
 *
 * - Cartão recorrente: Assinaturas sem plano associado (POST /preapproval, status "pending"),
 *   que devolve um init_point para o cliente cadastrar o cartão no Mercado Pago.
 * - Pix: pagamento avulso (POST /v1/payments, payment_method_id "pix") que libera 30 dias (ou 365 no anual).
 * - Anual no cartão: a mesma preapproval com frequency 12 (uma cobrança à vista por ano).
 */

const API = "https://api.mercadopago.com";

export interface MpPreapproval {
  id: string;
  status: "pending" | "authorized" | "paused" | "cancelled" | string;
  init_point?: string;
  external_reference?: string | null;
  payer_email?: string;
  next_payment_date?: string | null;
  auto_recurring?: { transaction_amount: number; currency_id: string; frequency: number; frequency_type: string };
}

export interface MpPayment {
  id: number;
  status: "approved" | "pending" | "in_process" | "rejected" | "cancelled" | "refunded" | "charged_back" | string;
  status_detail?: string;
  transaction_amount: number;
  currency_id: string;
  payment_method_id?: string;
  external_reference?: string | null;
  date_approved?: string | null;
  metadata?: Record<string, unknown>;
  point_of_interaction?: {
    transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string };
  };
}

export interface MpAuthorizedPayment {
  id: number;
  preapproval_id: string;
  status: string;
  transaction_amount: number;
  currency_id: string;
  payment?: { id: number; status: string; status_detail?: string } | null;
}

export class MercadoPagoError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
  }
}

export interface MercadoPagoClient {
  createPreapproval(input: {
    reason: string;
    amountBRL: number;
    payerEmail: string;
    externalReference: string;
    backUrl: string;
    /** meses entre cobranças: 1 = mensal, 12 = anual */
    frequencyMonths?: number;
  }): Promise<MpPreapproval>;
  getPreapproval(id: string): Promise<MpPreapproval>;
  cancelPreapproval(id: string): Promise<MpPreapproval>;
  createPixPayment(input: {
    description: string;
    amountBRL: number;
    payerEmail: string;
    externalReference: string;
    notificationUrl?: string;
    idempotencyKey?: string;
  }): Promise<MpPayment>;
  getPayment(id: string): Promise<MpPayment>;
  getAuthorizedPayment(id: string): Promise<MpAuthorizedPayment>;
}

export function createMercadoPagoClient(accessToken: string, fetchImpl: typeof fetch = fetch): MercadoPagoClient {
  async function call<T>(method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const headers: Record<string, string> = {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
    };
    if (method === "POST") headers["x-idempotency-key"] = idempotencyKey ?? randomUUID();
    const res = await fetchImpl(`${API}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = (data as { message?: string } | null)?.message ?? res.statusText;
      throw new MercadoPagoError(`Mercado Pago ${method} ${path}: ${res.status} ${msg}`, res.status, data);
    }
    return data as T;
  }

  return {
    createPreapproval: (i) =>
      call<MpPreapproval>("POST", "/preapproval", {
        reason: i.reason,
        external_reference: i.externalReference,
        payer_email: i.payerEmail,
        back_url: i.backUrl,
        status: "pending",
        auto_recurring: {
          frequency: i.frequencyMonths ?? 1,
          frequency_type: "months",
          transaction_amount: i.amountBRL,
          currency_id: "BRL",
        },
      }),
    getPreapproval: (id) => call<MpPreapproval>("GET", `/preapproval/${encodeURIComponent(id)}`),
    cancelPreapproval: (id) =>
      call<MpPreapproval>("PUT", `/preapproval/${encodeURIComponent(id)}`, { status: "cancelled" }),
    createPixPayment: (i) =>
      call<MpPayment>(
        "POST",
        "/v1/payments",
        {
          transaction_amount: i.amountBRL,
          description: i.description,
          payment_method_id: "pix",
          payer: { email: i.payerEmail },
          external_reference: i.externalReference,
          notification_url: i.notificationUrl,
          // sem date_of_expiration: o padrão do Mercado Pago para Pix é 24 h
        },
        i.idempotencyKey,
      ),
    getPayment: (id) => call<MpPayment>("GET", `/v1/payments/${encodeURIComponent(id)}`),
    getAuthorizedPayment: (id) => call<MpAuthorizedPayment>("GET", `/authorized_payments/${encodeURIComponent(id)}`),
  };
}

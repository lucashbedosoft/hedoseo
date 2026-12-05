/**
 * Cliente mínimo da API do Mercado Pago, via fetch (fetch injetável nos testes).
 * Só para os assinantes antigos: ler a assinatura e o pagamento que o webhook avisa e cancelar a renovação.
 * O checkout novo é pela Kiwify (reais) e pelo Stripe (dólar).
 */

const API = "https://api.mercadopago.com";

export interface MpPreapproval {
  id: string;
  status: "pending" | "authorized" | "paused" | "cancelled" | string;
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
  getPreapproval(id: string): Promise<MpPreapproval>;
  cancelPreapproval(id: string): Promise<MpPreapproval>;
  getPayment(id: string): Promise<MpPayment>;
  getAuthorizedPayment(id: string): Promise<MpAuthorizedPayment>;
}

export function createMercadoPagoClient(accessToken: string, fetchImpl: typeof fetch = fetch): MercadoPagoClient {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
    };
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
    getPreapproval: (id) => call<MpPreapproval>("GET", `/preapproval/${encodeURIComponent(id)}`),
    cancelPreapproval: (id) =>
      call<MpPreapproval>("PUT", `/preapproval/${encodeURIComponent(id)}`, { status: "cancelled" }),
    getPayment: (id) => call<MpPayment>("GET", `/v1/payments/${encodeURIComponent(id)}`),
    getAuthorizedPayment: (id) => call<MpAuthorizedPayment>("GET", `/authorized_payments/${encodeURIComponent(id)}`),
  };
}

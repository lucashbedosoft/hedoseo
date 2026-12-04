"use client";

import { useEffect, useState } from "react";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";

/** Intervalo entre as consultas ao plano. */
const EVERY_MS = 5_000;
/** Depois disso, para de consultar e explica o que fazer. */
const GIVE_UP_MS = 10 * 60_000;
const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=[^;]/;

const T = {
  pt: {
    waiting: "Esperando a confirmação da Kiwify…",
    checked: (s: string) => `Última consulta às ${s}. Consultamos a cada 5 segundos.`,
    ready: (plan: string) => `Pronto: o plano ${plan} já está liberado na sua conta.`,
    slow: "Ainda não chegou a confirmação. Pix e cartão costumam confirmar em poucos minutos; o plano aparece sozinho quando chegar. Se passar de 1 hora, escreva para suporte@hedoseo.com.br.",
    guestTitle: "Agora, entre com o MESMO e-mail da compra",
    guest: "O plano é liberado no e-mail que você usou na Kiwify. Crie a conta (ou entre) com esse mesmo e-mail e ele aparece no primeiro acesso.",
    create: "Criar conta com o e-mail da compra",
    login: "Já tenho conta: entrar",
    dash: "Ir para o painel",
    audit: "Fazer uma auditoria",
    otherEmail: "Não aparece? Confira se a conta usa o mesmo e-mail da compra.",
  },
  en: {
    waiting: "Waiting for the payment confirmation…",
    checked: (s: string) => `Last check at ${s}. We check every 5 seconds.`,
    ready: (plan: string) => `Done: the ${plan} plan is now active on your account.`,
    slow: "The confirmation hasn't arrived yet. Card payments usually confirm within a few minutes; the plan shows up on its own when it does. If it takes more than an hour, write to suporte@hedoseo.com.br.",
    guestTitle: "Now log in with the SAME email you used to pay",
    guest: "The plan is unlocked on the email you used to pay. Sign up (or log in) with that same email and it shows up on your first visit.",
    create: "Sign up with the purchase email",
    login: "I have an account: log in",
    dash: "Go to dashboard",
    audit: "Run an audit",
    otherEmail: "Not showing up? Check that the account uses the same email as the purchase.",
  },
};

type Status = { plan?: { id: string; name: string } };

/**
 * Retorno do checkout: com sessão, consulta /api/billing/status a cada 5 s e avisa quando o plano
 * pago aparece. Sem sessão, explica que o plano vai para o e-mail da compra.
 */
export function ReturnStatus({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [logged, setLogged] = useState<boolean | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const has = SESSION_COOKIE.test(document.cookie);
    setLogged(has);
    if (!has) return;
    const start = Date.now();
    let stop = false;
    const tick = async () => {
      try {
        const r = await fetch("/api/billing/status", { credentials: "same-origin", cache: "no-store" });
        const d = (r.ok ? await r.json() : null) as Status | null;
        setCheckedAt(new Date().toLocaleTimeString(lang === "en" ? "en-US" : "pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
        if (d?.plan && d.plan.id !== "free") {
          setPlan(d.plan.name);
          stop = true;
        }
      } catch {
        // rede caiu: tenta na próxima volta
      }
      if (Date.now() - start > GIVE_UP_MS) {
        setSlow(true);
        stop = true;
      }
    };
    void tick();
    const id = setInterval(() => (stop ? clearInterval(id) : void tick()), EVERY_MS);
    return () => clearInterval(id);
  }, [lang]);

  const signup = `${href(lang, "login")}?${lang === "en" ? "mode=signup" : "modo=criar"}&next=${encodeURIComponent(href(lang, "dashboard"))}`;
  const login = `${href(lang, "login")}?next=${encodeURIComponent(href(lang, "dashboard"))}`;

  if (logged === false)
    return (
      <div className="ret-box">
        <h2>{t.guestTitle}</h2>
        <p>{t.guest}</p>
        <div className="actions">
          <a className="btn btn-solid" href={signup}>
            {t.create}
          </a>
          <a className="btn btn-ghost" href={login}>
            {t.login}
          </a>
        </div>
      </div>
    );

  return (
    <div className="ret-box">
      <p className={`ret-status${plan ? " ok" : ""}`} role="status" aria-live="polite">
        {plan ? t.ready(plan) : slow ? t.slow : t.waiting}
      </p>
      {!plan && checkedAt && <p className="ret-note">{t.checked(checkedAt)}</p>}
      {!plan && <p className="ret-note">{t.otherEmail}</p>}
      <div className="actions">
        <a className="btn btn-solid" href={href(lang, "dashboard")}>
          {t.dash}
        </a>
        <a className="btn btn-ghost" href={href(lang, "audit")}>
          {t.audit}
        </a>
      </div>
    </div>
  );
}

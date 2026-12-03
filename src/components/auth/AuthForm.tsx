"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import type { Lang } from "@/lib/lang";
import { authCodeField, authMessage, isInfoCode, type AuthCode } from "@/lib/supabase/auth-errors";
import { forgotPassword, signIn, signInWithGoogle, signUp, updatePassword, type AuthState } from "./actions";
import { AUTH_PATHS, type Mode } from "./paths";

/*
 * Formulários de login, cadastro, "esqueci a senha" e senha nova.
 * - Mensagens só por código (src/lib/supabase/auth-errors.ts), no idioma da página.
 * - Validação própria (noValidate): a do navegador fala o idioma do navegador, não o da página.
 * - Erro ligado ao campo (aria-invalid + aria-describedby) e foco no campo com problema.
 * - Botão fica desabilitado e com "Entrando…" enquanto envia: sem clique duplo.
 */

type Field = "email" | "password" | "password2";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const T = {
  pt: {
    titles: {
      entrar: <>Bem-vindo <em>de volta.</em></>,
      criar: <>Crie sua conta <em>grátis.</em></>,
      senha: <>Esqueceu a <em>senha?</em></>,
    },
    sentTitles: { senha: <>Confira o seu <em>e-mail.</em></>, criar: <>Confirme o seu <em>e-mail.</em></> },
    resetSub: "Digite o e-mail da sua conta. Mandamos um link para você criar uma senha nova.",
    email: "E-mail",
    emailPh: "voce@empresa.com.br",
    password: "Senha",
    rule: "Pelo menos 8 caracteres.",
    show: "Mostrar senha",
    buttons: { entrar: ["Entrar", "Entrando…"], criar: ["Criar conta", "Criando a conta…"], senha: ["Enviar link", "Enviando…"] },
    terms: (terms: string, privacy: string) => (
      <>
        Ao criar a conta você concorda com os <a href={terms}>Termos de uso</a> e a <a href={privacy}>Política de privacidade</a>.
      </>
    ),
    google: ["Entrar com o Google", "Abrindo o Google…"],
    or: "ou",
    sentTo: "Enviado para",
    spam: "Não chegou em alguns minutos? Veja a caixa de spam ou peça de novo.",
    resend: "Enviar de novo",
    returnTo: (host: string) => (
      <>
        Depois, você volta para a auditoria de <strong>{host}</strong>.
      </>
    ),
    newPw: "Senha nova",
    repeat: "Repita a senha nova",
    save: ["Salvar e entrar", "Salvando…"],
  },
  en: {
    titles: {
      entrar: <>Welcome <em>back.</em></>,
      criar: <>Create your <em>free account.</em></>,
      senha: <>Forgot your <em>password?</em></>,
    },
    sentTitles: { senha: <>Check your <em>email.</em></>, criar: <>Confirm your <em>email.</em></> },
    resetSub: "Enter your account email. We'll send you a link to create a new password.",
    email: "Email",
    emailPh: "you@company.com",
    password: "Password",
    rule: "At least 8 characters.",
    show: "Show password",
    buttons: { entrar: ["Log in", "Logging in…"], criar: ["Create account", "Creating your account…"], senha: ["Send link", "Sending…"] },
    terms: (terms: string, privacy: string) => (
      <>
        By creating an account you agree to the <a href={terms}>Terms of use</a> and the <a href={privacy}>Privacy policy</a>.
      </>
    ),
    google: ["Continue with Google", "Opening Google…"],
    or: "or",
    sentTo: "Sent to",
    spam: "Nothing after a few minutes? Check your spam folder or ask again.",
    resend: "Send again",
    returnTo: (host: string) => (
      <>
        Afterwards, you&apos;ll go back to the audit of <strong>{host}</strong>.
      </>
    ),
    newPw: "New password",
    repeat: "Repeat the new password",
    save: ["Save and log in", "Saving…"],
  },
} as const;

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const Eye = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {!open && <path d="M4 4l16 16" />}
  </svg>
);

/** Aviso do formulário (erro ou confirmação). Código desconhecido não mostra nada. */
export function Notice({ code, lang, id }: { code: AuthCode | null | undefined; lang: Lang; id?: string }) {
  const msg = authMessage(code, lang);
  if (!code || !msg) return null;
  const info = isInfoCode(code);
  return (
    <p id={id} className={`notice ${info ? "ok" : "err"}`} role={info ? "status" : "alert"}>
      {msg}
    </p>
  );
}

/**
 * Mensagem mostrada: a última resposta do servidor (state) ou o resultado da validação no navegador.
 * `v` muda a cada envio (e no "Enviar de novo"), para o foco ir ao lugar certo só nessas horas,
 * e não enquanto a pessoa digita.
 */
function useShownCode(state: AuthState) {
  const [local, setLocal] = useState({ code: state.code, from: state, v: 0 });
  let cur = local;
  if (local.from !== state) {
    // Resposta nova do servidor: ela passa a valer (padrão do React para estado derivado).
    cur = { code: state.code, from: state, v: local.v + 1 };
    setLocal(cur);
  }
  const set = (code: AuthCode | null, moveFocus = true) =>
    setLocal((l) => ({ code, from: state, v: moveFocus ? l.v + 1 : l.v }));
  return [cur.code, cur.v, set] as const;
}

/** Roda `focus` uma vez por envio (quando `v` muda e nada está sendo enviado). */
function useFocusAfterSubmit(v: number, pending: boolean, focus: () => void) {
  const handled = useRef(v);
  useEffect(() => {
    if (pending || handled.current === v) return;
    handled.current = v;
    focus();
  });
}

type InputProps = {
  name: Field;
  label: string;
  error: AuthCode | null;
  describedBy?: string;
  hint?: string;
  lang: Lang;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onEdit: (f: Field) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name" | "ref">;

/** Campo com rótulo, regra visível, erro ligado ao campo e (na senha) o botão de mostrar. */
function Input({ name, label, error, describedBy, hint, lang, inputRef, onEdit, type, ...rest }: InputProps) {
  // Um formulário por página: ids fixos.
  const id = `auth-${name}`;
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  const msg = error ? authMessage(error, lang) : null;
  const ids = [hint && `${id}-hint`, msg && `${id}-err`, describedBy].filter(Boolean).join(" ") || undefined;
  const input = (
    <input
      ref={inputRef}
      id={id}
      name={name}
      type={isPassword && show ? "text" : type}
      aria-invalid={msg ? true : undefined}
      aria-describedby={ids}
      onChange={() => onEdit(name)}
      {...rest}
    />
  );
  return (
    <div className={`field${msg ? " has-err" : ""}`}>
      <label className="vlabel" htmlFor={id}>
        {label}
      </label>
      {isPassword ? (
        <div className="pw">
          {input}
          <button
            type="button"
            className="pw-toggle"
            aria-controls={id}
            aria-pressed={show}
            aria-label={T[lang].show}
            title={T[lang].show}
            onClick={() => setShow((s) => !s)}
          >
            <Eye open={!show} />
          </button>
        </div>
      ) : (
        input
      )}
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
      {msg && (
        <p id={`${id}-err`} className="field-err">
          {msg}
        </p>
      )}
    </div>
  );
}

function Submit({ pending, label, busy }: { pending: boolean; label: string; busy: string }) {
  return (
    <>
      <button className="btn btn-solid" type="submit" disabled={pending}>
        {pending ? busy : label}
        {!pending && <Arrow />}
      </button>
      <span className="sr-only" role="status">
        {pending ? busy : ""}
      </span>
    </>
  );
}

/** Confere os campos antes de enviar. Devolve o primeiro problema, ou null. */
function check(form: HTMLFormElement, opts: { minLength: number; repeat: boolean }): AuthCode | null {
  const val = (n: Field) => {
    const el = form.elements.namedItem(n);
    return el instanceof HTMLInputElement ? el.value : null;
  };
  const email = val("email");
  if (email !== null) {
    if (!email.trim()) return "email_required";
    if (!EMAIL.test(email.trim())) return "invalid_email";
  }
  const pw = val("password");
  if (pw !== null) {
    if (!pw) return "password_required";
    if (pw.length < opts.minLength) return "password_short";
  }
  if (opts.repeat && pw !== val("password2")) return "password_mismatch";
  return null;
}

function useFieldRefs() {
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const password2 = useRef<HTMLInputElement>(null);
  return { email, password, password2 } as const;
}

const ACTIONS = { entrar: signIn, criar: signUp, senha: forgotPassword };

/** Login, cadastro e "esqueci a senha" (a aba vem da URL). */
export function AuthForm({
  lang,
  mode,
  next,
  url,
  email: initialEmail,
  initialCode,
  google,
  permalink,
}: {
  lang: Lang;
  mode: Mode;
  next: string;
  url: string | null;
  email: string;
  initialCode: AuthCode | null;
  google: boolean;
  /** Endereço desta tela: vira o action do formulário (HTML válido e envio funcionando antes do JavaScript). */
  permalink: string;
}) {
  const t = T[lang];
  const p = AUTH_PATHS[lang];
  const [state, formAction, pending] = useActionState(ACTIONS[mode], { code: initialCode }, permalink);
  const [, googleAction] = useActionState(signInWithGoogle, { code: null }, permalink);
  const [code, v, setCode] = useShownCode(state);
  const [email, setEmail] = useState(initialEmail);
  const refs = useFieldRefs();
  const title = useRef<HTMLHeadingElement>(null);

  const sent = code !== null && isInfoCode(code) && mode !== "entrar";
  const field = authCodeField(code);
  const formError = code && !field && !isInfoCode(code) ? code : null;
  const noticeId = "auth-notice";

  // Depois de enviar: foco no campo com erro, ou no título quando o formulário dá lugar à confirmação.
  useFocusAfterSubmit(v, pending, () => {
    if (sent) title.current?.focus();
    else if (field) refs[field].current?.focus();
    else if (formError) (mode === "entrar" ? refs.password : refs.email).current?.focus();
    else refs.email.current?.focus();
  });

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const problem = check(e.currentTarget, { minLength: mode === "criar" ? MIN_PASSWORD : 0, repeat: false });
    if (problem) {
      e.preventDefault();
      setCode(problem);
    }
  };
  const onEdit = (f: Field) => {
    if (field === f) setCode(null, false);
  };
  const fieldError = (f: Field) => (field === f ? code : null);
  const host = url ? new URL(url).host : null;
  const [label, busy] = t.buttons[mode];

  if (sent) {
    return (
      <>
        <h1 id="auth-title" ref={title} tabIndex={-1}>
          {t.sentTitles[mode === "criar" ? "criar" : "senha"]}
        </h1>
        <div className="auth-sent">
          <Notice code={code} lang={lang} />
          {email && (
            <p className="auth-sent-to">
              {t.sentTo} <strong>{email}</strong>
            </p>
          )}
          <p className="auth-sub">{t.spam}</p>
          {mode === "senha" && (
            <button type="button" className="btn btn-ghost" onClick={() => setCode(null)}>
              {t.resend}
            </button>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <h1 id="auth-title" ref={title} tabIndex={-1}>
        {t.titles[mode]}
      </h1>
      {mode === "senha" && <p className="auth-sub">{t.resetSub}</p>}
      {host && mode !== "senha" && <p className="auth-sub">{t.returnTo(host)}</p>}

      <Notice code={formError} lang={lang} id={noticeId} />

      {google && mode !== "senha" && (
        <>
          <form action={googleAction} className="auth-oauth">
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="next" value={next} />
            <input type="hidden" name="url" value={url ?? ""} />
            <GoogleButton label={t.google[0]} busy={t.google[1]} />
          </form>
          <p className="auth-or">
            <span>{t.or}</span>
          </p>
        </>
      )}

      <form action={formAction} onSubmit={onSubmit} className="auth-form" noValidate>
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="url" value={url ?? ""} />
        <Input
          name="email"
          label={t.email}
          type="email"
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          placeholder={t.emailPh}
          value={email}
          onInput={(e) => setEmail(e.currentTarget.value)}
          error={fieldError("email")}
          describedBy={formError ? noticeId : undefined}
          lang={lang}
          inputRef={refs.email}
          onEdit={onEdit}
        />
        {mode !== "senha" && (
          <Input
            name="password"
            label={t.password}
            type="password"
            autoComplete={mode === "criar" ? "new-password" : "current-password"}
            hint={mode === "criar" ? t.rule : undefined}
            error={fieldError("password")}
            describedBy={formError ? noticeId : undefined}
            lang={lang}
            inputRef={refs.password}
            onEdit={onEdit}
          />
        )}
        <Submit pending={pending} label={label} busy={busy} />
        {mode === "criar" && <p className="auth-terms">{t.terms(p.terms, p.privacy)}</p>}
      </form>
    </>
  );
}

function GoogleButton({ label, busy }: { label: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-ghost" type="submit" disabled={pending}>
      {/* "G" oficial de quatro cores (regra de marca do botão "Entrar com o Google") */}
      <svg viewBox="0 0 48 48" aria-hidden="true" className="g-logo">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      {pending ? busy : label}
    </button>
  );
}

/** Senha nova, depois que o link do e-mail abriu a sessão. */
export function NewPasswordForm({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [state, formAction, pending] = useActionState(updatePassword, { code: null }, AUTH_PATHS[lang].password);
  const [code, v, setCode] = useShownCode(state);
  const refs = useFieldRefs();
  const field = authCodeField(code);
  const formError = code && !field ? code : null;

  useFocusAfterSubmit(v, pending, () => {
    if (field) refs[field].current?.focus();
    else if (formError) refs.password.current?.focus();
  });

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const problem = check(e.currentTarget, { minLength: MIN_PASSWORD, repeat: true });
    if (problem) {
      e.preventDefault();
      setCode(problem);
    }
  };
  const onEdit = (f: Field) => {
    if (field === f) setCode(null, false);
  };

  return (
    <>
      <Notice code={formError} lang={lang} id="auth-notice" />
      <form action={formAction} onSubmit={onSubmit} className="auth-form" noValidate>
        <input type="hidden" name="lang" value={lang} />
        <Input
          name="password"
          label={t.newPw}
          type="password"
          autoComplete="new-password"
          hint={t.rule}
          error={field === "password" ? code : null}
          describedBy={formError ? "auth-notice" : undefined}
          lang={lang}
          inputRef={refs.password}
          onEdit={onEdit}
        />
        <Input
          name="password2"
          label={t.repeat}
          type="password"
          autoComplete="new-password"
          error={field === "password2" ? code : null}
          lang={lang}
          inputRef={refs.password2}
          onEdit={onEdit}
        />
        <Submit pending={pending} label={t.save[0]} busy={t.save[1]} />
      </form>
    </>
  );
}

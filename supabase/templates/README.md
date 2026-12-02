# Modelos de e-mail do Supabase Auth

Os e-mails de confirmação de cadastro e de senha nova saem do Supabase, não do código. Estes arquivos são os modelos
nos dois idiomas: o cadastro grava `lang` ("pt" ou "en") nos metadados do usuário (`src/components/auth/actions.ts`)
e o modelo escolhe o texto por `.Data.lang`. Conta sem `lang` (as antigas) recebe em português.

Para aplicar: painel do Supabase > Authentication > Email Templates.

| Modelo no painel | Arquivo | Assunto sugerido |
|---|---|---|
| Confirm signup | `confirmation.html` | `Confirme seu e-mail · Confirm your email` |
| Reset password | `recovery.html` | `Senha nova na Hedoseo · New Hedoseo password` |

O link do e-mail usa `token_hash` em vez de `{{ .ConfirmationURL }}`: `/auth/callback` confirma com `verifyOtp`, que
funciona em qualquer navegador. O link padrão do Supabase usa PKCE e só funciona no mesmo navegador que pediu o e-mail
(abrir pelo app do Gmail, por exemplo, dava "link expirou"). `{{ .RedirectTo }}` já traz `/auth/callback?next=...`
(o código sempre manda o `next`), então o link só acrescenta `&token_hash=...&type=...`.

Cole o conteúdo do arquivo no corpo e o assunto na linha de assunto. O assunto fica nos dois idiomas porque é um só
para todas as contas.

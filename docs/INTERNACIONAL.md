# Idiomas: português e inglês

O site inteiro existe em português (URLs sem prefixo) e em inglês (em `/en`). Os preços continuam em reais e o
pagamento continua pelo Mercado Pago nos dois idiomas.

## Como está montado

- **Duas árvores de páginas, cada uma com seu layout raiz:**
  - `src/app/(pt)/...`: `<html lang="pt-BR">`. As URLs de sempre (`/`, `/precos`, `/painel`...) não mudaram.
  - `src/app/(en)/en/...`: `<html lang="en">`.
  - `api/`, `auth/`, `sitemap.ts` e `robots.ts` ficam na raiz e servem os dois idiomas.
  - A home é HTML estático: `public/landing.html` em `/` e `public/landing-en.html` em `/en` (rewrites em
    `next.config.ts`). Texto novo na landing precisa ir para os dois arquivos.
  - `src/app/global-not-found.tsx` é o 404 de endereços que não caem em nenhuma das duas árvores (em português).
    Endereços `/en/...` inexistentes caem em `src/app/(en)/en/[...rest]` e mostram o 404 em inglês.
- **Telas compartilhadas:** as telas maiores são um componente só, com a prop `lang`, usado pelas duas rotas:
  - login: `src/components/auth/`;
  - painel: `src/components/dashboard/`;
  - auditoria: `src/components/audit/AuditPage.tsx`;
  - preços: `src/app/(pt)/precos/PricingView.tsx`.
- **Rotas por idioma:** `ROUTES` e `href(lang, chave)` em `src/lib/i18n.ts`:

  | Chave | Português | Inglês |
  |---|---|---|
  | home | `/` | `/en` |
  | pricing | `/precos` | `/en/pricing` |
  | audit | `/auditoria` | `/en/audit` |
  | guides | `/guia` | `/en/guides` |
  | login | `/entrar` | `/en/login` |
  | dashboard | `/painel` | `/en/dashboard` |
  | terms | `/termos` | `/en/terms` |
  | privacy | `/privacidade` | `/en/privacy` |

  Os guias são pares de slug em `src/content/guides-en.ts`, registrados com `registerTranslation`. O hreflang
  (`languageAlternates` / `languageAlternatesEn`) e o sitemap usam esses pares sozinhos.
- **Relatório:** o idioma vai do cliente até o motor:
  - o cliente manda `lang` para `/api/audit/free` e `/api/audit`;
  - o motor recebe `runAudit(url, opts, business, lang)`;
  - checks: `src/lib/checks/en.ts`;
  - correções e prompts: `src/lib/fixes`;
  - perda estimada, bloco de GEO (`src/lib/geo.ts`), recomendação de plano e erros de acesso também saem traduzidos;
  - o PageSpeed é consultado com `locale=en`.

  O relatório guarda `lang`. A reauditoria semanal repete o idioma da última auditoria do site, e o e-mail de
  alerta sai nesse idioma.
- **Pagamento em inglês:**
  - preço em R$, com uma estimativa em US$ ao lado (`USD_PER_BRL` na página de preços, só para exibição);
  - só cartão, sem Pix;
  - o checkout recebe `lang` e devolve o cliente para `/en/subscription/return`.

## O que continua em português

- **E-mails do Supabase Auth** (confirmação e senha nova). Os modelos ficam no painel do Supabase, em
  Authentication > Email Templates, e são um só para todas as contas.
- **Auditorias salvas antes desta mudança:** o painel em inglês mostra o texto delas como foi gravado.
- **Painel de métricas** (`/admin/metrics`): é só para uso interno.

## Para traduzir uma página nova

1. Ponha o texto num dicionário `{ pt: ..., en: ... }` no componente e receba `lang` como prop.
2. Crie a rota em `src/app/(en)/en/...` e acrescente a chave em `ROUTES`, para o hreflang e a troca de idioma
   funcionarem.
3. Passe `altHref` para o `Shell`/`SiteTop`/`SiteFoot`, para que o botão EN/PT leve à mesma página no outro idioma.
4. Acrescente a URL ao `sitemap.ts`.

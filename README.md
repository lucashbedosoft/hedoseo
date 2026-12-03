# Hedoseo

App web de **SEO técnico**: o usuário cola a URL do site, o Hedoseo rastreia as páginas e
aponta todos os problemas técnicos, com nota por categoria e recomendação de correção.

## Rodando

```bash
npm install
npm run dev                         # http://localhost:3000
npm test                            # testes (unitários + ponta a ponta num site de exemplo)
TEST_DATABASE_URL=postgres://... npm test   # inclui os testes do store Postgres (recria as tabelas!)
npm run audit -- exemplo.com.br 30  # auditoria pelo terminal (30 = máx. de páginas)
```

## Contas e histórico

Login, histórico de auditorias, reauditoria semanal e alerta por e-mail usam Supabase e Resend.
Configuração e suposições em `docs/CONTAS.md`. Sem as variáveis do Supabase o app roda como antes, sem login.

## API

- `POST /api/audit/free` com `{ "url": "exemplo.com.br" }` → `FreeAuditPreview`: nota, notas por
  categoria, os 3 problemas mais urgentes e a contagem do que ficou bloqueado. É o que a landing usa.
  Limite de 5 análises por IP a cada 10 minutos (`429`).
- `POST /api/audit` com o mesmo corpo → `AuditReport` completo (ver `src/lib/report-types.ts`), dentro da
  cota do plano. Logado (cookie) ou com `Authorization: Bearer hk_...` usa a cota da conta; sem, a cota grátis do IP.
- `POST /api/leads` com `{ "email", "url"? }` → registra o interesse em criar conta.

Erros: `400` (corpo/URL inválidos), `402` (cota do plano esgotada), `422` (site inacessível ou host interno), `429`, `500`.

## Landing

`public/landing.html` é a landing de hedoseo.com.br (HTML estático, sem build). O `next.config.ts`
serve esse arquivo em `/` (e `public/landing-en.html` em `/en`), então o formulário chama `/api/audit/free`
na mesma origem.
Os dois arquivos são editados à mão e precisam ficar em paridade (mesma estrutura, textos traduzidos). Os números que
aparecem neles (páginas da auditoria grátis, preços, verificações) vêm de `src/lib/billing/plans.ts` e do motor: ao
mudar lá, confira nos dois HTML.

## Idiomas

O site inteiro está em português (`/`) e em inglês (`/en`), inclusive o relatório da auditoria, as correções, os
prompts e o bloco de GEO. As APIs de auditoria aceitam `lang: "pt" | "en"`. Os preços continuam em reais, com
pagamento no Mercado Pago; em inglês só há cartão (sem Pix) e aparece uma estimativa em US$. Detalhes em
[docs/INTERNACIONAL.md](docs/INTERNACIONAL.md).


## Planos e assinatura (Mercado Pago)

| Rota | O que faz |
|---|---|
| `GET /api/plans` | planos, preços e limites |
| `POST /api/account` (logado) | gera ou troca a chave de API `hk_...` da conta (aparece uma vez só) |
| `GET /api/billing/status` | plano atual, assinatura e uso do mês |
| `POST /api/billing/checkout` `{ plan: "starter"\|"pro"\|"agency", method: "card"\|"pix", interval?: "month"\|"year" }` | cartão → `checkoutUrl`; Pix → QR Code (30 dias, ou 365 no anual) |
| `POST /api/billing/cancel` `{ subscriptionId }` | cancela a renovação; acesso segue até o fim do período |
| `POST /api/webhooks/mercadopago` | notificações do Mercado Pago (assinadas) |

Configuração: copie `.env.example`, aplique `supabase/migrations/` no Supabase e cadastre
o webhook no painel do Mercado Pago (eventos "Pagamentos" e "Planos e assinaturas").
Detalhes e suposições em `docs/DECISIONS.md`.

## Estrutura

```
src/
  app/
    (pt)/                   # páginas em português (layout raiz pt-BR; URLs sem prefixo)
    (en)/en/                # páginas em inglês (layout raiz en) — ver docs/INTERNACIONAL.md
    api/audit/route.ts      # relatório completo (aceita lang)
    api/audit/free/route.ts # prévia grátis usada pela landing (aceita lang)
    api/leads/route.ts      # cadastro de interesse (e-mail)
  components/               # telas compartilhadas pelos dois idiomas (auth, dashboard, audit, report)
  lib/
    report-types.ts         # contrato do relatório (backend ↔ UI)
    audit.ts                # orquestra: crawl → checks → nota
    free-preview.ts         # corta o relatório completo na prévia grátis
    rate-limit.ts           # limite por IP em memória
    scoring.ts              # cálculo das notas
    crawler/
      crawler.ts            # crawl BFS com concorrência, orçamento de tempo e limite de páginas
      fetch.ts              # fetch com cadeia de redirecionamentos, timeout e limite de tamanho
      guard.ts              # proteção SSRF (bloqueia IPs internos)
      parse.ts              # extrai do HTML tudo que os checks usam
      robots.ts, sitemap.ts # leitura de robots.txt e sitemaps
    checks/
      index.ts              # registro de todos os checks
      types.ts              # interface Check + helpers
      status.ts, crawlability.ts, indexability.ts, onpage.ts,
      links.ts, performance.ts, structured-data.ts, security.ts, mobile.ts
public/landing.html         # landing servida em "/"
public/landing-en.html      # a mesma landing em inglês, servida em "/en"
tests/                      # vitest + servidor HTTP de exemplo com problemas conhecidos
docs/DECISIONS.md           # decisões de arquitetura e suposições
```

## Adicionando um check

```ts
// src/lib/checks/onpage.ts
defineCheck({
  id: "og-image-missing",
  category: "onpage",
  severity: "notice",
  title: "Páginas sem og:image",
  description: "...",
  recommendation: "...",
  run: (ctx) => pagesWhere(ctx, (p) => !p.ogImage),
}),
```

Se o check precisa de um dado novo da página, adicione o campo em `PageData`
(`crawler/types.ts`) e extraia em `crawler/parse.ts`. Checks nunca reparseiam HTML.
Depois registre em `checks/index.ts` (se for um arquivo novo) e cubra no
`tests/fixture-server.ts` + `tests/audit.e2e.test.ts`.

## Checks atuais (50)

| Categoria | Checks |
|---|---|
| crawlability | 4xx, 5xx, inacessível, cadeia de redirects, redirect temporário, robots.txt ausente/erro/bloqueia tudo/sem sitemap, URLs bloqueadas, sitemap ausente, sitemap com URLs ruins |
| indexability | noindex, noindex no sitemap, canonical ausente/múltipla/para outra URL/quebrada/outro domínio |
| onpage | title ausente/longo/curto/duplicado/múltiplo, meta description ausente/tamanho/duplicada, H1 ausente/múltiplo, headings pulando nível, conteúdo raso, imagens sem alt |
| links | internos quebrados, externos quebrados, links para redirects, nofollow interno, página sem links internos |
| performance | TTFB lento, HTML pesado, sem compressão, imagens sem lazy loading |
| structured-data | JSON-LD inválido, sem dados estruturados, home sem Organization/WebSite |
| security | sem HTTPS, conteúdo misto, sem HSTS |
| mobile | sem viewport, viewport não responsivo, sem `lang` |

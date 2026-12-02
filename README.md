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

## Idiomas

O site inteiro está em português (`/`) e em inglês (`/en`), inclusive o relatório da auditoria, as correções e os
prompts. Os preços continuam em reais, com pagamento por cartão no Mercado Pago; em inglês o Pix fica escondido e
aparece uma estimativa em US$. Detalhes em [docs/INTERNACIONAL.md](docs/INTERNACIONAL.md).

## Contas e histórico

Login, histórico de auditorias, reauditoria semanal e alerta por e-mail usam Supabase e Resend.
A reauditoria semanal (`/api/cron/reaudit`) roda só para contas com assinatura paga e válida (Pro ou Agência)
e manda alerta quando a nota cai, quando surge um problema crítico ou quando algo piora a visibilidade em IAs
(robôs de IA bloqueados, JSON-LD quebrado, conteúdo só em JavaScript).
Configuração e suposições em `docs/CONTAS.md`. Sem as variáveis do Supabase o app roda como antes, sem login.

## API

- `POST /api/audit/free` com `{ "url": "exemplo.com.br" }` → `FreeAuditPreview`: análise rápida (poucos
  segundos, até 6 páginas, sem PageSpeed e sem IA paga) com nota, checklist da página inicial (title,
  description, H1–H3, canonical, OpenGraph, robots.txt, sitemap, tempo de resposta, JSON-LD e acesso de IAs),
  os 3 problemas mais urgentes e a contagem do que ficou bloqueado. É o que a home usa.
  O problema mais importante que tem correção vem com o código e os prompts prontos (Cursor/Claude Code,
  ChatGPT etc.); os demais vêm com `locked: true` e `lockedIssues` lista os nomes do que o Pro libera, sem URLs.
- `POST /api/events` com `{ "name": "result_view"|"prompt_copy"|"unlock_click", "vid", "host"? }` → `204`.
  Eventos do funil gravados na tabela `events` (o servidor grava sozinho `scan`, `scan_error`,
  `checkout_start` e `audit_run`). Base das métricas do admin.
  Limite de 5 análises por IP a cada 10 minutos (`429`). Teto de 25 s (`504`).
- `POST /api/audit` com o mesmo corpo → `AuditReport` completo (ver `src/lib/report-types.ts`), dentro da
  cota do plano. Logado (cookie) ou com `Authorization: Bearer hk_...` usa a cota da conta; sem, a cota grátis do IP.
- `POST /api/leads` com `{ "email", "url"? }` → registra o interesse em criar conta.

Erros: `400` (corpo/URL inválidos), `402` (cota do plano esgotada), `422` (site inacessível, bloqueado ou host
interno), `429`, `503` (falha nossa) e `504` (site lento). Erros do site analisado vêm como
`{ error, code, title, hint, technical }` (ver `src/lib/crawler/access-error.ts`): `timeout`, `dns`, `refused`,
`reset`, `tls`, `redirect_loop`, `private_host`, `blocked` (firewall/anti-robô), `auth_required`, `not_found`,
`client_error`, `server_error`, `not_html`, `unreachable`. Nunca sai stack nem erro 500 cru.

## Home

`src/app/page.tsx` (com `HomeScanner.tsx` e `home.css`) é a home de hedoseo.com.br: o visitante cola a URL
e recebe o diagnóstico sem cadastro. O visual do site inteiro está em `src/components/hedo/hedo.css`
(tema claro, uma fonte, um acento azul, sem gradientes).


## Planos e assinatura (Mercado Pago)

| Rota | O que faz |
|---|---|
| `GET /api/plans` | planos, preços e limites |
| `POST /api/account` (logado) | gera ou troca a chave de API `hk_...` da conta (aparece uma vez só) |
| `GET /api/billing/status` | plano atual, assinatura e uso do mês |
| `POST /api/billing/checkout` `{ plan: "pro"\|"agency", method: "card"\|"pix", cycle: "monthly"\|"annual" }` | cartão → `checkoutUrl` (anual = 1 cobrança a cada 12 meses); Pix → QR Code (30 dias ou 1 ano) |
| `POST /api/billing/cancel` `{ subscriptionId }` | cancela a renovação; acesso segue até o fim do período |
| `POST /api/webhooks/mercadopago` | notificações do Mercado Pago (assinadas) |

Configuração: copie `.env.example`, aplique `supabase/migrations/` no Supabase e cadastre
o webhook no painel do Mercado Pago (eventos "Pagamentos" e "Planos e assinaturas").
Detalhes e suposições em `docs/DECISIONS.md`.

Plano anual: 10× o mensal (2 meses grátis): Pro R$ 1.470/ano, Agência R$ 3.970/ano. `/precos` abre no anual
(`?ciclo=mensal` abre no mensal). A migração `20261202000000_anual_eventos.sql` cria a coluna `cycle` e a tabela `events`.

Prompts de correção: são montados por modelos determinísticos a partir do que o crawler encontrou
(`src/lib/fixes/prompts.ts`), sem chamar nenhuma IA paga. Custo zero por prompt e mesma saída para o
mesmo erro, por isso não há cache de prompts.

## Métricas (/admin/metrics)

Só para os e-mails em `ADMIN_EMAILS` (logados); para os outros a página é 404. Lê o banco direto (`DATABASE_URL`):

- **Funil** (hoje, 7 e 30 dias): testaram uma URL → viram o resultado completo → clicaram em Desbloquear prompts →
  abriram o checkout → assinaram. Pessoas distintas por etapa, a partir da tabela `events`.
- **Receita**: MRR (anual conta 1/12), New MRR, Churned MRR e Net New MRR do mês. As datas de início e de
  cancelamento (`subscriptions.started_at` e `cancelled_at`) são mantidas por um gatilho no Postgres.
- **Fluxo de caixa** do mês: pagamentos aprovados (o anual entra inteiro) menos os custos lançados na própria
  página (tabela `costs`: API, infraestrutura, marketing, outros).
- **Custo de API por assinante ativo** e por 1.000 páginas rastreadas.
- **Retenção**: assinantes com 2+ auditorias próprias nos últimos 14 dias contra os em risco de churn (as
  reauditorias semanais automáticas não contam como uso).
- **Calculadora de CAC, LTV, LTV:CAC e payback**, já preenchida com os números do mês, com alerta vermelho
  abaixo de 3x ou acima de 12 meses de payback.

Cálculos em `src/lib/metrics/compute.ts` (testados em `tests/metrics.test.ts`). Migração: `20261202000100_metricas.sql`.
Em desenvolvimento sem Supabase a página abre sem login, com os dados em memória.

## Estrutura

```
src/
  app/
    (pt)/                   # páginas em português (layout raiz pt-BR; URLs sem prefixo)
    (en)/en/                # páginas em inglês (layout raiz en) — ver docs/INTERNACIONAL.md
    api/audit/route.ts      # relatório completo (aceita lang: "pt" | "en")
    api/audit/free/route.ts # análise rápida usada pela home
    api/leads/route.ts      # cadastro de interesse (e-mail)
  components/               # telas compartilhadas pelos dois idiomas (auth, dashboard, audit, home, report)
  lib/
    report-types.ts         # contrato do relatório (backend ↔ UI)
    audit.ts                # orquestra: crawl → checks → nota
    free-preview.ts         # corta o relatório completo na prévia grátis
    quick-scan.ts           # análise rápida da home + checklist SEO/GEO
    audit-errors.ts         # erro da auditoria -> resposta amigável
    rate-limit.ts           # limite por IP em memória
    scoring.ts              # cálculo das notas
    crawler/
      crawler.ts            # crawl BFS com concorrência, orçamento de tempo e limite de páginas
      fetch.ts              # fetch com cadeia de redirecionamentos, timeout e limite de tamanho
      guard.ts              # proteção SSRF (bloqueia IPs internos)
      access-error.ts       # por que o site não pôde ser analisado (bloqueio, DNS, SSL, timeout...)
      parse.ts              # extrai do HTML tudo que os checks usam
      robots.ts, sitemap.ts # leitura de robots.txt e sitemaps
    checks/
      index.ts              # registro de todos os checks
      types.ts              # interface Check + helpers
      status.ts, crawlability.ts, indexability.ts, onpage.ts,
      links.ts, performance.ts, structured-data.ts, security.ts, mobile.ts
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

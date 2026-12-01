# HedosSEO

App web de **SEO técnico**: o usuário cola a URL do site, o HedosSEO rastreia as páginas e
aponta todos os problemas técnicos, com nota por categoria e recomendação de correção.

## Rodando

```bash
npm install
npm run dev                         # http://localhost:3000
npm test                            # testes (unitários + ponta a ponta num site de exemplo)
npm run audit -- exemplo.com.br 30  # auditoria pelo terminal (30 = máx. de páginas)
```

## Contas e histórico

Login, histórico de auditorias, reauditoria semanal e alerta por e-mail usam Supabase e Resend.
Configuração e suposições em `docs/CONTAS.md`. Sem as variáveis do Supabase o app roda como antes, sem login.

## API

`POST /api/audit` com `{ "url": "exemplo.com.br" }` → `AuditReport` (ver `src/lib/report-types.ts`).
Erros: `400` (corpo/URL inválidos), `422` (site inacessível ou host interno), `500`.

## Estrutura

```
src/
  app/
    api/audit/route.ts      # endpoint HTTP
    page.tsx                # página provisória (a interface 3D substitui)
  lib/
    report-types.ts         # contrato do relatório (backend ↔ UI)
    audit.ts                # orquestra: crawl → checks → nota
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

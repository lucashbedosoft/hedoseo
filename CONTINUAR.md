# Onde paramos (dez/2026)

Para qualquer IA (Gemini, ChatGPT, Claude, Cursor): leia AGENTS.md antes de tudo e siga as regras.

## Como começar
- Stack: Next.js 15 (src/app), Supabase, Kiwify (reais), Stripe (dólar), Mercado Pago (só assinantes antigos). Landings estáticas em public/landing.html e public/landing-en.html. Deploy na Vercel Hobby.
- Instalar: `npm ci`. Antes de qualquer merge: `npm run typecheck`, `npm run lint`, `npm test`, `npx next build` (não há CI no GitHub).
- Fluxo: branch nova, PR, squash merge. Nunca push direto na main. Junte mudanças pequenas num PR só (cada merge = 1 deploy).
- Nunca enfraqueça src/lib/crawler/guard.ts (SSRF). Webhooks conferem a assinatura no corpo cru primeiro. As duas landings ficam em paridade.
- Checks da auditoria ficam em src/lib/checks; texto em inglês em en.ts; correção em src/lib/fixes; peso em loss.ts. Mudou o motor? Suba ENGINE_VERSION.

## Próximos passos, em ordem
Sem pendências abertas no momento.

## Feito recentemente
- Prévia grátis com o que a conta libera; segredo do cron em tempo constante (#44).
- llms.txt com a moeda certa por idioma; descrições de preço ≤160 (#45).
- Relatório com uma escala de impacto; conselho de plano coerente; resultado com `?url=`; sem Inter (#46).
- Checks novos: `schema-faq-not-visible`, `schema-structure-invalid`, `llms-txt-broken-links`, `ai-question-unanswered`; ENGINE_VERSION 4 (#47).
- Auditoria de código (#48): cadastro com e-mail confirmado quando há compra pendente ou e-mail de admin; cron limitado por plano, 8×80 sem PageSpeed; alerta só compara reauditorias agendadas; Stripe ignora evento velho de assinatura encerrada; cancelar Kiwify → 409; 1 e-mail por leadToken; checkout MP morto removido.
- Lacunas vs concorrentes (#49): páginas com mais problemas, CSV `?by=page`, PDF com marca da agência (texto, salvo no localStorage).
- Conta apagada no Auth e recriada com o mesmo e-mail religada automaticamente em `ensureAccount` (com `ON UPDATE CASCADE` nas FKs de `accounts`).
- Link público para compartilhar relatório (`/relatorio/[token]` e `/en/report/[token]`, controle no painel).
- Marca da agência salva no servidor (`accounts.brand_name`, `brand_contact`, `brand_logo` até 120 KB) com logo no PDF e no link compartilhado.
- Contraste de rótulos cinza sobre superfícies coloridas corrigido em `/precos` (`hedo.css`).
- Dica (`advisory: true`) para SVG inline grande ou imagem base64 (`inline-media-bloat`, `ENGINE_VERSION = 5`).
- Provas (`Issue.evidence.snippet`) para checks de HTML e sondas do site (`probes`).
- Grafo de links internos (`src/lib/link-graph.ts` + `LinkGraph.tsx`) no relatório.
- Comparação com concorrente na mesma auditoria (`competitorUrl` em `/api/audit` + `src/lib/competitor.ts` + `Report.tsx`).

## Pendente
- Nada de nome de autor/CNPJ: decisão do dono.

## Infra
- Sem CI no GitHub: rode `npm run typecheck`, `npm run lint`, `npm test` e `npx next build` antes do merge.
- Supabase: confirmação de e-mail ligada (mailer_autoconfirm=false). `IP_HASH_SALT` existe na Vercel.

## Feedback de usuários (Reddit r/WebsiteSEO)
- Nota de 0 a 100 diz pouco sozinha: priorizar pelo que dá para fazer. **Feito** (ordem por alcance, abaixo); a nota continua a mesma.
- HEAD que volta 405 precisa cair para GET antes de chamar o link de quebrado. **Feito** (`src/lib/crawler/crawler.ts`).
- Mitos de SEO só como dica, nunca tirando ponto; tamanho do título em caracteres é dica (advisory). **Feito**.
- Proporção texto/HTML não é checada, e deve continuar fora. Ela só às vezes pega SVG enorme inline ou imagem em base64: **aberto**, ideia possível de dica (advisory) específica para isso.
- Silenciar problema por site. **Feito**.
- Agrupar por quantas páginas o problema pega e pelo esforço de correção: correção de template (≥ 50% das páginas HTML e ≥ 5) sobe acima de problemas pontuais um nível mais graves, com o selo "Correção de template: conserta N páginas de uma vez". **Feito neste PR** (`priorityRank` em `src/lib/report-meta.ts`).
- Prova de cada problema para repassar ao dev: URL de exemplo, status HTTP e o header relevante (Location, X-Robots-Tag, Content-Type...), tirados da resposta que o crawler já guardou. **Feito neste PR** (`evidenceFor` em `src/lib/audit.ts`, campo `Issue.evidence`). Aberto: prova para checks de HTML (trecho do código) e para os testes do site (probes).

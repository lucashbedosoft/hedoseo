# Onde paramos (dez/2026)

Para qualquer IA (Gemini, ChatGPT, Claude, Cursor): leia AGENTS.md antes de tudo e siga as regras.

## Como começar
- Stack: Next.js 15 (src/app), Supabase, Kiwify (reais), Stripe (dólar), Mercado Pago (só assinantes antigos). Landings estáticas em public/landing.html e public/landing-en.html. Deploy na Vercel Hobby.
- Instalar: `npm ci`. Antes de qualquer merge: `npm run typecheck`, `npm run lint`, `npm test`, `npx next build` (não há CI no GitHub).
- Fluxo: branch nova, PR, squash merge. Nunca push direto na main. Junte mudanças pequenas num PR só (cada merge = 1 deploy).
- Nunca enfraqueça src/lib/crawler/guard.ts (SSRF). Webhooks conferem a assinatura no corpo cru primeiro. As duas landings ficam em paridade.
- Checks da auditoria ficam em src/lib/checks; texto em inglês em en.ts; correção em src/lib/fixes; peso em loss.ts. Mudou o motor? Suba ENGINE_VERSION.

## Próximos passos, em ordem
1. Corrigir conta apagada e recriada com o mesmo e-mail (ver Pendente).
2. Link público para compartilhar o relatório (token + migração).
3. Marca da agência salva no servidor, com logo no PDF.
4. Comparar o site com um concorrente na mesma auditoria.
5. Grafo de links internos.

## Feito recentemente
- Prévia grátis com o que a conta libera; segredo do cron em tempo constante (#44).
- llms.txt com a moeda certa por idioma; descrições de preço ≤160 (#45).
- Relatório com uma escala de impacto; conselho de plano coerente; resultado com `?url=`; sem Inter (#46).
- Checks novos: `schema-faq-not-visible`, `schema-structure-invalid`, `llms-txt-broken-links`, `ai-question-unanswered`; ENGINE_VERSION 4 (#47).
- Auditoria de código (#48): cadastro com e-mail confirmado quando há compra pendente ou e-mail de admin; cron limitado por plano, 8×80 sem PageSpeed; alerta só compara reauditorias agendadas; Stripe ignora evento velho de assinatura encerrada; cancelar Kiwify → 409; 1 e-mail por leadToken; checkout MP morto removido.
- Lacunas vs concorrentes (#49): páginas com mais problemas, CSV `?by=page`, PDF com marca da agência (texto, salvo no localStorage).

## Pendente
- Conta apagada no Supabase e recriada com o mesmo e-mail trava (`accounts.email` único). Não usar FK com cascade: apagaria assinaturas e pagamentos. Opção: no `ensureAccount`, em conflito de e-mail com id órfão, religar o id.
- Link público do relatório (precisa token + migração e cuidado com dados do cliente).
- Logo no PDF white-label (CSP + storage); marca salva no servidor, não só no navegador.
- Comparar com concorrente e grafo de links internos.
- Rótulo cinza sobre cor em /precos (contraste baixo apontado pelo impeccable).
- Nada de nome de autor/CNPJ: decisão do dono.

## Infra
- Sem CI no GitHub: rode `npm run typecheck`, `npm run lint`, `npm test` e `npx next build` antes do merge.
- Supabase: confirmação de e-mail ligada (mailer_autoconfirm=false). `IP_HASH_SALT` existe na Vercel.

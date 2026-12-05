# Onde paramos (dez/2026)

Leia AGENTS.md antes de tudo.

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

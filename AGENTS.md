# Regras para qualquer IA ou pessoa que mexa neste repositório

Valem para Claude, Cursor, Codex, Gemini, Copilot e qualquer outra ferramenta.

## Custo de deploy (Vercel, plano Hobby)
- Só a `main` gera deploy: `vercel.json` tem `ignoreCommand` e a Vercel pula o build de qualquer outra branch. Cada merge na `main` é 1 deploy. O limite é de 100 por dia e 4 horas de CPU por mês, e passar disso pode pausar o site.
- Trabalhe em branch e abra PR. **Nunca dê push direto na `main`.**
- Junte mudanças pequenas num PR só. Não faça commit vazio nem feche e reabra PR para "chutar" um resultado.
- **Cron no `vercel.json` só 1 vez por dia**: o Hobby recusa o deploy de cron que roda com mais frequência. Hoje só existe `/api/cron/reaudit`, diário.

## Segurança
- O Hedoseo busca URLs digitadas por qualquer pessoa. **Não enfraqueça `src/lib/crawler/guard.ts`** (proteção contra SSRF). Todo endereço interno, inclusive IPv6 mapeado, precisa continuar bloqueado, e os testes em `tests/units.test.ts` cobrem isso.
- Webhooks de pagamento (Stripe, Kiwify, Mercado Pago) conferem a assinatura sobre o corpo cru antes de qualquer outra coisa. Mantenha assim.
- Nunca ponha chave, senha ou token no código, no PR ou em log.

## Antes de abrir o PR
- `npm run typecheck` e `npm test` precisam passar.
- As landings `public/landing.html` e `public/landing-en.html` ficam em paridade (mesma estrutura, textos traduzidos).

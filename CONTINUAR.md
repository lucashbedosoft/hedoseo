# Continuar o trabalho (Hedoseo + Hedo Finance)

Cole este arquivo inteiro como primeira mensagem na nova conversa.

## Projetos
- **Hedoseo** (auditoria SEO): repo `lucashbedosoft/hedoseo`, Next.js 15, Supabase `fkvbfbwsqfppihowtnsd`, Vercel `prj_rV5kn1tpNzo6IktR7QdCl60ADEs1` (time `team_Mlltdv8vWCqQsDBiSv7LvgCV`). Brasil paga pela Kiwify (BRL), resto do mundo pelo Stripe (USD). Starter US$9/70, Pro US$24/189, Agency US$59/399. Os 6 `STRIPE_PRICE_*` já estão na Vercel e o checkout foi conferido.
- **Hedo Finance** (dados de ações/FII/ETF BR, EUA e UCITS): repo `lucashbedosoft/hedo-finance-1-`, Vite + React 19 + Express (`api/index.ts`), Supabase `fshotqelxuvtbdynzkkm`, Vercel `prj_xAgulNP1tDltPhjHnSJuAhqhfc7v`. PRO custa US$9/mês ou US$79/ano no Stripe, e a Kiwify cobra em BRL.

## Decisões do dono (não mudar)
- PRO do Finance: o Top 10 fica travado em 9 rankings (Bazin, Renda em Dólar, BDR dividendos, Graham, Fórmula Mágica, Menor EV/EBITDA, Consistência e Momento, Compounders, US REITs). IA: 3 perguntas por dia no grátis, ilimitada no PRO. Exportar CSV só no PRO. Ficha de ativo, comparador, carteira e rankings de ETF são grátis.
- Fontes do Finance: Rosarivo, Karla e IBM Plex Mono. Não trocar.
- Não esconder dados (P/L e ROE reais). "Sem dividendo" aparece como "0,00%", e o rótulo curto é "< 12m".
- Domínio .com fica para depois. Não gastar esforço nisso.
- Pode publicar melhorias direto (PR, depois merge e conferência ao vivo), desde que não quebre nada.
- Textos para Reddit: nada de vendedor, sem falar de plano pago, e conferir as regras do sub antes. O r/Bogleheads removeu o post pela regra 1.

## Estado em 2026-12-04
- **Finance PR 147** (`fix/cripto-fora-de-todos`): cripto sai da aba Todos e fica só na aba Cripto. Se não tiver sido mergeado, conferir o preview da Vercel e fazer squash merge.
- **Finance `feat/etf-carteira`** (já no remoto, testes passando, ainda sem PR): carteira completa de 31 ETFs com cron diário gravando em `market_cache`, rota `/api/etf-holdings/:symbol`, e datas ex e de pagamento nos proventos. Falta: merge da origin/main, `npx tsc --noEmit`, `npm run test:node`, abrir o PR, merge, conferir /ativo/voo e /en/asset/spy ao vivo e rodar o cron uma vez.
- **Finance `feat/demonstrativos`** (pode estar incompleta): demonstrativos anuais e trimestrais, rota `/api/asset/:symbol/financials` e seção carregada sob demanda na ficha. Ver o último commit da branch para saber o que falta.
- **Hedoseo**: PRs 32 a 41 mergeados (Stripe USD, silenciar alerta por site, comparar com a auditoria anterior, exportar CSV etc.).

## Próximos passos sugeridos
1. Integrar as duas branches acima.
2. Sentry (Finance): `sync-fundamentals-bulk` tem timeout sem tratamento, e `/api/market/overview` faz N+1 requisições.
3. Funil de assinatura no PostHog nos dois sites.
4. Deixar as abas de classe (Cripto, BDRs) mais visíveis na tabela do Finance.

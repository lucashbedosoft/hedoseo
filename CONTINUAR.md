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

## Estado em 2026-12-04 (22h UTC)
- **Finance**: PRs 147 (cripto fora da aba Todos), 148 (`feat/etf-carteira`) e 149 (`feat/demonstrativos`) mergeados, junto com 150 (cursor dos gráficos) e 151 (moedas). PR 152 (`fix/fontes-neutras`, tirar nomes de fornecedores privados de dados) está aberto.
- Rotas `/api/etf-holdings/:symbol` e `/api/asset/:symbol/financials` estão no ar, mas respondem `not_synced`/`no_data` porque os crons ainda não rodaram. Primeiras rodadas: `sync-etf-holdings` às 06:40 e 07:55 UTC, `sync-statements` entre 08:10 e 15:55 UTC.
- Falta: depois das rodadas, conferir /ativo/voo e /en/asset/spy, e os demonstrativos de PETR4, ITUB4, WEGE3 e AAPL (capex, dividendos, casamento ticker→CNPJ).
- **Hedoseo**: PRs 32 a 41 mergeados (Stripe USD, silenciar alerta por site, comparar com a auditoria anterior, exportar CSV etc.).

## Próximos passos sugeridos
1. Conferir os dados dos crons novos (acima).
2. Sentry (Finance): `sync-fundamentals-bulk` tem timeout sem tratamento, e `/api/market/overview` faz N+1 requisições.
3. Funil de assinatura no PostHog nos dois sites.
4. Deixar as abas de classe (Cripto, BDRs) mais visíveis na tabela do Finance.

# Hedo Finance pronto para o Reddit: plano (03/12/2026)

Este plano usa cinco pesquisas feitas no site ao vivo em 03/12/2026 (concorrência, Reddit/CVM, precisão dos dados, UX e técnico). As provas estão em `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/hf/` (subpastas `concorrencia/`, `reddit-cvm/`, `dados/`, `ux/shots/`, `tecnico/`). O código só foi lido, nada foi editado. O formato segue o do Hedoseo (`/home/user/hedoseo/docs/pesquisa/2026-12-03-reddit.md`).

---

## 1. Diagnóstico em 5 linhas

1. **A base é boa.** O plano grátis não tem nenhum anúncio (o Investidor10 tem 4 scripts de anúncio por ficha). O preço de PETR4, VALE3 e RECV3 e o DY batem com o Investidor10. Graham e Bazin estão calculados certo. O anual a R$ 199,99 é o mais barato do mercado. O Google recebe a página já montada.
2. **O dado não é confiável em todas as telas.** A mesma ficha mostra números diferentes antes e depois de carregar (VALE3: P/L 116x vira 410x). O ranking de FIIs perde MXRF11, HGLG11 e KNRI11 na virada do mês. A "liquidez" do FII é contada em cotas e não em reais. O TER do VWRA está errado, e UCITS é justamente o diferencial do site.
3. **O site fala como analista e cobra por isso.** Tem termômetro "Otimista/Bullish", selos "Descontado", cinco notas diferentes por ativo, Top 10 do Bazin pago e uma IA que se apresenta como "Analista Sênior". Pela CVM (Res. 20 e Ofício 13/2020), cobrar assinatura por isso caracteriza análise profissional, e o aviso "não é recomendação" não resolve.
4. **O paywall fica no lugar errado.** O Investidor10 dá de graça o Top 37 do Bazin, e o Hedo esconde o Top 10. A IA responde "limite atingido" já na primeira pergunta. No Reddit, esse tipo de bloqueio é chamado de isca.
5. **Ninguém conhece o site.** O Hedo não aparece no Google em "preço teto bazin", "ranking FII" nem "ETF UCITS". Não há prova social nenhuma. O sitemap tem cerca de 26 mil páginas, a maioria fichas rasas, e algumas são de tickers "fantasma" com preço errado.

**Onde o Hedo pode vencer:** ser o "justETF brasileiro + Investidor10 sem anúncios" para quem investe também no exterior (B3 + EUA + UCITS em reais, com o imposto retido no exterior explicado). Isso só vale se os dados de UCITS estiverem 100% corretos.

---

## 2. Riscos que gerariam hate (com evidência)

### A. Dados errados ou contraditórios (bastam 30 s comparando com o Investidor10)
| Risco | Evidência |
|---|---|
| Ficha muda de número depois de carregar | VALE3: HTML do servidor com P/L 116,15x e payout 1.138%; após carregar, P/L 410,43x e payout 4.008% (`dados/ext/hf_vale3.html` vs `dados/ev_vale3.png`). Mesmo problema em MXRF11 (VP/cota 9,17 vs 9,93) e ITUB4. Causa: duas rotas de dados, `server/catalogAssetPages.ts:191-230` e `server/marketService.ts` + `server/fundamentalsBases.ts:155-200`. |
| Ranking de FIIs some com os grandes no início do mês | `/api/rankings-rows?slug=maiores-dividendos-fiis`: só 24 qualificados e 272 bloqueados. MXRF11, HGLG11, KNRI11 e KNCR11 caem por "Histórico < 12 meses". Causa: janela de 365 dias em `server/marketService.ts:5262-5266` (reproduzido em `dados/qf.ts`). |
| Ranking que o Google lê fura a própria regra | O HTML mostra MANA11 com DY de 29,97% sob o texto "DY ≤ 24%". O código aplica 18% (`src/utils/qualityFilter.ts:1359-1364`). |
| "Liquidez diária" de FII em cotas, sem unidade | MXRF11 aparece com "583,3 mil"; o Investidor10 mostra R$ 29,48 M (`src/lib/fundamentalDerivationEngine.ts:1543-1552`). |
| "Patrimônio Líquido" do FII é, na verdade, o valor de mercado | MXRF11 com R$ 4,99 bi no Hedo; o PL real é R$ 5,20 bi (`fundamentalDerivationEngine.ts:1530-1536`). |
| P/L e P/VP não batem com preço ÷ LPA ou VPA da mesma tela | ITUB4: P/VP 2,08, mas 40,85 ÷ 21,71 = 1,88. BBAS3: P/L 7,38, mas a conta dá 6,46 (`server/fundamentalsBases.ts:185-195`). |
| TER do VWRA errado e contraditório | Na mesma página aparecem "0,20%", "—" e "N/D"; o justETF informa 0,14%. Valor fixo no código em `src/data/irishUcitsEtfs.ts:74-77`. |
| Tickers fantasma no Google | `/ativo/petr4m` mostra R$ 55,26 (+32%) enquanto PETR4 está em R$ 41,07. `/ativo/mxrf11q` aparece como "Ação B3". Todas essas páginas são indexáveis (`server/catalogAssetPages.ts:405`). |
| Imposto errado | Na ficha de PETR4: "R$ 872 líquidos… isento de IR", mas o DY inclui JCP, que tem 17,5% retido. Todos os proventos aparecem como "Dividendo". "Pagamentos 4x/ano" aparece ao lado de 8 meses listados. |
| Comparador contradiz a ficha | No comparador, PETR4 tem margem "—" e ROIC "Não aplicável ao setor"; na ficha aparecem 23,85% e 21,40% (`src/utils/appleSideBySideComparator.ts:1245-1248`). |
| Mesma empresa repetida nos rankings | HSBC, HSBA e H1SB34 nas posições #46, #47 e #48 de Gigantes; também PBR/PBR.A e ITUB4/ITUB. A AUDITORIA.md diz que isso foi corrigido, mas continua acontecendo (`src/utils/companyClassKey.ts`). |

### B. CVM (vira denúncia, não só comentário)
- **Termômetro "Pessimista → Muito Otimista" ("Bullish")** em `/ativo/bbas3` (`reddit-cvm/s7-Funda-Termômet.png`; `server/aiService.ts:2189-2233`; `src/components/AssetDetailPanel.tsx:219`).
- **Veredictos com adjetivo**, como "Abaixo do Preço Justo • Margem Positiva", "Descontado", "Ações Baratas" no título SEO e "Sinal de cautela" (`src/utils/finance.ts:2002, 2112-2158`; `src/data/marketUniverse.ts:478`; `src/utils/assetSeo.ts:513, 1707`).
- **Top 10 do Bazin/Graham pago** (`src/utils/finance.ts:1992-2010`, `isProExclusive: true`). Pelo Ofício-Circular CVM/SIN 13/2020, cobrar assinatura caracteriza atividade profissional de análise.
- **Sugestão de troca de ativo** ("Alternativa com Fundamentos Superiores", em `src/components/PortfolioUpgradeRadar.tsx`). Isso se enquadra como consultoria pela Res. CVM 19, art. 17, que vale também para algoritmos.
- **IA chamada de "Analista Sênior"**, com um prompt que manda omitir o aviso legal (`server/aiService.ts:1495-1501, 2518`).
- **Selo "Conformidade CVM 20"** em todas as páginas (`src/components/Footer.tsx:213`). Não existe certificação disso, então o selo é fácil de atacar.

### C. SEO e velocidade
- Cerca de 26,4 mil URLs no sitemap. Na amostra, 26 de 40 eram fichas-modelo de ~349 palavras. Há 373 fracionários (PETR4F etc.) duplicando o ticker principal (`tecnico/res_pt.txt`).
- O FAQ estruturado da home diz que o site "não cobra" e tem "cotações em tempo real" (`src/utils/seo.ts:337-342`). O site mostra "atraso de 15 min" e vende um plano PRO.
- Lighthouse no celular deu entre 59 e 75 (bloqueio de 1,4 a 4,7 s). A home tem CLS de 0,19 a 0,23. Os números foram medidos numa máquina lenta, mas o padrão é real, e alguém vai colar o print do PageSpeed.
- O `robots.txt` bloqueia `/en/contact` sem querer, por causa da regra `Disallow: /en/conta`.

### D. Paywall e honestidade comercial
- A IA responde "Limite diário gratuito atingido" na primeira pergunta e abre o checkout sem clique (`ux/shots/ai_query_m.png`; `api/index.ts:3344-3348`). Ao mesmo tempo, /planos promete um "limite diário" grátis.
- Os rankings PRO abrem com 10 linhas borradas ocupando a tela inteira, e a coluna "Teto Bazin 6%" do ranking grátis permite remontar esse mesmo ranking (`src/utils/rankingsTableHelpers.ts:302-310, 786-792`).
- /planos mostra "MAIS ESCOLHIDO" sem nenhum dado que comprove, e o preço riscado "De R$ 359,88" é apenas 12 vezes o mensal (`src/components/PricingPlansView.tsx:689`).
- O rodapé fala em "fontes oficiais", mas a própria ficha diz que os dados vêm do "Yahoo Finance".

### E. Bugs visíveis
- Cabeçalho da tabela da home com textos sobrepostos, em PT e EN (`src/components/AssetTable.tsx:2796`).
- A busca por "itau" não traz ITUB4 nem ITSA4 (`src/hooks/useRemoteGlobalAssetSearch.ts:78-83`).
- Horário em UTC exibido como se fosse de Brasília ("16:31" quando são 13:31; `AssetDetailPanel.tsx:2739`). A mesma ficha mostra "Ao vivo", "cache" e "atraso de 15 min".
- Ficha com "calculando…" ainda na tela depois de 25 s.
- O número de ativos varia entre páginas: 12.492, 13.000+, 13.513, 13.520 e 15.427.
- "NATIVE" aparece sem tradução, e `/en/plans` dá 404.
- O bundle público expõe o login do GitHub e a mensagem do último commit (`src/hooks/useFinnhubLivePrice.ts:40`).

---

## 3. As 10 mudanças de maior impacto

| # | Mudança | Esforço | Arquivos principais |
|---|---|---|---|
| 1 | **Uma única fonte de dados por ativo.** O HTML do servidor passa a embutir exatamente o que a API devolve. Um teste compara P/L, P/VP, LPA, VPA, DY e valor de mercado entre os dois em cerca de 30 tickers. | M | `server/catalogAssetPages.ts:191-230`, `server/marketService.ts`, `server/fundamentalsBases.ts:155-200` |
| 2 | **Múltiplos calculados na hora** (preço ao vivo ÷ LPA ou VPA exibido), com teste de que a diferença fica abaixo de 1%. Um só "DY 12M" em todas as telas. Calculadora Bazin usando o DPA real. | M | `server/fundamentalsBases.ts:185-195`, `src/utils/finance.ts:1176` |
| 3 | **Corrigir FIIs:** contagem de 12 meses tolerante à virada do mês, liquidez em reais (média), PL do informe da CVM, número de cotistas e mesmo motor de ranking no HTML e na API. | P–M | `server/marketService.ts:5262-5287`, `server/rankingsDataService.ts:856`, `src/utils/qualityFilter.ts:1359-1431`, `src/lib/fundamentalDerivationEngine.ts:1530-1552`, `server/fiiMonthlyReport.ts` |
| 4 | **Limpeza CVM:** tirar o termômetro, os veredictos e os adjetivos ("barata", "descontado", "atrativo", "líder", "sinal de"), as notas agregadas (Radar /100, Hedo Score, Valuation /100) e a sugestão de troca de ativo. Renomear a IA para "assistente de dados", com a mesma trava anti-recomendação em todos os prompts e um filtro na saída. Estender o teste de termos proibidos. Manter os cards de percentil por setor, que já são neutros e bem feitos. | M | `server/aiService.ts:1495-1501, 2189-2233, 2518`, `src/components/AssetDetailPanel.tsx:219`, `src/utils/killerFeaturesEngine.ts:1857-1862`, `src/utils/seo.ts:1986`, `src/data/marketUniverse.ts`, `src/components/PortfolioUpgradeRadar.tsx`, `src/lib/seoAndLaunchGate.test.ts:247`, `api/index.ts:3561` |
| 5 | **Mudar o que é PRO:** rankings e fichas 100% abertos, inclusive Bazin e Graham. O PRO passa a vender conveniência: alertas, exportação, régua pessoal, histórico e carteira multimoeda. A IA segue uma regra só, com contador honesto, sem abrir o checkout sozinho. | M | `src/utils/finance.ts:1992-2010`, `src/utils/rankingsTableHelpers.ts:786-792`, `src/components/RankingsView.tsx:2731, 2881`, `api/index.ts:3344-3348`, `src/components/AiAnalystPanel.tsx:281, 976`, `src/components/PricingPlansView.tsx` |
| 6 | **UCITS impecável** (o diferencial): TER, patrimônio do fundo (AUM), top 10 posições e data, com fonte e data visíveis; conferência dos 50 UCITS mais buscados contra o KID do emissor. A tabela de períodos do VWRA usa a mesma série do gráfico. | M | `src/data/irishUcitsEtfs.ts:74-77`, `scripts/ucitsVerification.json` |
| 7 | **Imposto correto:** separar JCP de dividendo, mostrar o DY líquido de verdade, citar a regra dos R$ 50 mil/mês (Lei 15.270/2025) e corrigir "4x/ano". | M | fluxo de proventos (`dividendCalendarSync`), FAQ das fichas, comparador |
| 8 | **Indexação enxuta e honesta:** tirar os tickers fantasma e os fracionários (301 ou canonical para o ticker principal), deixar no sitemap só as fichas com conteúdo (começar com 2 a 3 mil), usar a data real de atualização, fazer o FAQ estruturado igual ao texto visível e corrigir o `robots.txt`. | M | `server/catalogAssetPages.ts:405`, gerador de sitemap, `src/utils/seo.ts:337-342`, `server/robotsPrivatePaths.test.ts` |
| 9 | **Home e primeira impressão:** frase de proposta ("Ações, FIIs e ETFs UCITS. Sem anúncios."), busca grande, B3 como padrão em PT, cabeçalho da tabela corrigido, CLS zerado, número único de ativos, "Reclamações" no rodapé, busca "itau" trazendo ITUB4, horários em `America/Sao_Paulo` com um único selo de atualização e fim do "calculando…" sem prazo. | P–M | `src/components/HomeMarketsHeader.tsx:52`, `src/components/AssetTable.tsx:2796`, `src/utils/globalSearch.ts`, `src/components/AssetDetailPanel.tsx:2720-2745` |
| 10 | **Honestidade comercial e legal:** trocar o rodapé por "fontes públicas (Yahoo, B3, CVM)", tirar "Conformidade CVM 20" e os mais de 15 sobretítulos, tirar "MAIS ESCOLHIDO" e o preço riscado, deixar um aviso sóbrio único, completar a privacidade (IA/OpenRouter, transferência internacional, razão social e CNPJ) e corrigir o vazamento de env no bundle. | P | `src/components/Footer.tsx:213`, `src/components/PricingPlansView.tsx:330, 689, 925`, página `/privacidade`, `src/hooks/useFinnhubLivePrice.ts:40` |

Fica para depois do lançamento (escala G): histórico de 5 a 10 anos de DRE e balanço pela CVM, histórico de proventos com data COM e tipo, rankings por setor em URLs próprias, ficha de FII no nível do Funds Explorer e app na Play Store (TWA).

---

## 4. Direção de design: **evoluir, não refazer**

**Recomendação: manter o padrão "Hallmark Console" (papel e grafite, Newsreader + IBM Plex) e evoluir.**

**Por que manter:**
- A pesquisa de UX concluiu que o visual "já está no nível dos concorrentes": coeso no claro e no escuro, sem estouro de largura no celular, com foco de teclado visível, um ótimo estado vazio na carteira e uma 404 útil.
- O estilo editorial e sóbrio ajuda contra o hate "landing com cara de IA" (TabNews, 12/01/2026).
- Refazer custaria semanas e não resolveria nenhum dos riscos acima, que são de dados, texto e paywall.

**O que evoluir:**
1. **Menos, e mais claro.** Cortar o jargão inflado, como "Detector de Elo Fraco", "Auditoria Tributária Internacional", "Valuation Intrínseco em tempo real" e "Bazin 6% de Sobrevivência". Trocar por rótulos simples e factuais.
2. **Um formato de leitura só.** Os cards de percentil por setor ("P/VP menor que o de 91% das 47 ações do setor") viram o padrão do site, no lugar de notas e selos.
3. **Celular primeiro nos rankings.** Abas e filtros vão para um botão "Filtros", com a meta de pelo menos 3 linhas de ativo na primeira tela.
4. **Home com proposta e busca** acima da tabela.
5. **Menos movimento e menos destaque PRO.** Sem 10 linhas borradas; no máximo um card compacto.

---

## 5. Etapas entregáveis em ordem

### Etapa 1: Dados e motor confiáveis
Inclui as mudanças 1, 2, 3, 6 e 7, a deduplicação ADR/BDR/ação local e o bloqueio de fundamentos após evento corporativo (caso CTVA, P/VP 0,22).

**Pronto quando:**
- Um teste automático compara o HTML do servidor com a API em 30 fichas (PETR4, VALE3, ITUB4, BBAS3, BBSE3, TAEE11, MXRF11, HGLG11, KNRI11, KNCR11, IVVB11, BOVA11, AAPL, AAPL34, VWRA, CSPX…). Nenhuma diferença.
- Em todas essas fichas, P/L = preço ÷ LPA e P/VP = preço ÷ VPA, com erro abaixo de 1%.
- Com "hoje" simulado para 03/12, MXRF11, HGLG11, KNRI11 e KNCR11 aparecem no ranking de FIIs. O teto de DY no texto é o mesmo do código.
- A liquidez do FII aparece em R$ e fica a até 2x do Investidor10. O PL vem da CVM.
- TER e AUM dos 50 UCITS conferidos contra o KID do emissor, com data e fonte exibidas.
- JCP separado de dividendo em ITUB4, BBAS3 e PETR4, com DY líquido correto.
- Nenhuma empresa aparece duas vezes em nenhum ranking.

### Etapa 2: Site honesto e exemplar (CVM, SEO, textos)
Inclui as mudanças 4, 8 e 10.

**Pronto quando:**
- O teste de termos proibidos (`/otimista|pessimista|bullish|bearish|cauteloso|descontad|barat[oa]s?|atrativ|sinal de|líder|recomend/`) passa em todo o `src/`, no `server/` e no HTML de 30 fichas e 23 rankings.
- O HTML indexável não tem nenhuma nota agregada (/100, /10, "Score").
- Os prompts de IA não usam a palavra "Analista" e todos têm a trava anti-recomendação.
- Nenhum ticker com sufixo M/Q/F está indexável. O sitemap só tem fichas com conteúdo próprio, com data real.
- O FAQ estruturado é igual ao texto visível. Uma busca por "tempo real" e "real-time" em src/ e server/ não acha nada.
- O `robots.txt` libera `/en/contact`.
- A privacidade lista os suboperadores de IA, a transferência internacional, a razão social e o CNPJ.
- Existe uma página pública de metodologia e de "erros corrigidos".
- Um advogado de mercado de capitais deu parecer escrito.

### Etapa 3: Conversão e visual
Inclui a mudança 9 e as evoluções de design da seção 4.

**Pronto quando:**
- A home mostra a proposta e a busca na primeira tela, em 1440x900 e em 390x844.
- O cabeçalho da tabela não se sobrepõe em 1280 e 1440 px, em PT e EN.
- O CLS da home no celular fica abaixo de 0,1.
- O PageSpeed (PSI oficial) no celular dá 80 ou mais na home, em PETR4 e num ranking.
- "itau" traz ITUB4 em 1º lugar.
- Todos os horários aparecem em BRT, com um selo de atualização por tela.
- Nada fica em "calculando…" por mais de 5 s sem um fallback.
- O ranking no celular mostra pelo menos 3 linhas na primeira tela.
- O número de ativos é o mesmo em todas as páginas.
- Não sobra nenhum "NATIVE" sem tradução, e `/en/plans` redireciona.

### Etapa 4: Conta e assinatura
Inclui a mudança 5, mais o teste de ponta a ponta de PIX e cartão, do cancelamento em 1 clique e da garantia de 7 dias.

**Pronto quando:**
- Nenhum ranking ou ficha tem conteúdo de análise trancado.
- A tabela de /planos bate com o comportamento real, testado como anônimo, como grátis logado e como PRO.
- A IA mostra "Restam N hoje" ou "Recurso PRO", nunca "limite atingido" sem uso, e nunca abre o checkout sem clique.
- Não há "MAIS ESCOLHIDO" nem preço "De" riscado.
- Uma compra real com PIX e uma com cartão funcionam, e o cancelamento e o reembolso foram testados.
- Os endpoints `/api/health` e `/api/billing/status` não expõem a configuração.
- O rate limit é compartilhado entre instâncias.

### Etapa 5: Lançamento
Ordem dos posts:
1. TabNews e r/SideProject, com um post de bastidor: projeto solo, fontes, como calcula Bazin e Graham, erros encontrados e corrigidos, link no fim.
2. r/brasil, só no fim de semana, com título neutro e depois de falar com os mods.
3. r/investimentos e r/farialimabets, só com aprovação dos mods. Sem aprovação, apenas responder perguntas, sem link.
4. r/eupersonalfinance, em inglês, só depois de o UCITS estar impecável.
5. r/investing, r/Bogleheads e r/dividends: nunca postar link. Lá a autopromoção dá ban permanente.

O post não usa texto gerado por IA, não cita IA no título e não repete o mesmo texto em vários subs no mesmo dia.

**Pronto quando:**
- As etapas 1 a 4 estão no verde.
- As regras de cada sub foram conferidas ao vivo em `/about/rules`, e há respostas dos mods guardadas.
- Existe a página de transparência com números reais.
- Há uma lista de respostas preparadas para as perguntas certas ("de onde vem o dado?", "como ganham dinheiro?", "por que não o Status Invest?", "é recomendação?").
- Alguém de fora (não o dono) conferiu 10 fichas contra o Investidor10 sem achar divergência.

---

## 6. O que depende do dono

1. **Caminho na CVM.** Opção A: abrir tudo, tirar juízos de valor e vender só conveniência (barato, recomendado agora). Opção B: contratar um analista CNPI credenciado para assinar o conteúdo (caro, definitivo). Em qualquer caso, contratar o parecer de um advogado de mercado de capitais antes do lançamento.
2. **O que o PRO vende** depois de abrir os rankings: confirmar a lista (alertas, exportação, régua pessoal, histórico, carteira multimoeda, IA sem limite?) e se os preços de R$ 29,99 e R$ 199,99 continuam.
3. **IA no plano grátis:** dar N consultas por dia (quantas? só com login?) ou assumir "IA só PRO".
4. **Dados da empresa** para a privacidade e o rodapé: razão social, CNPJ e endereço do controlador.
5. **Fonte dos dados de UCITS:** KID ou factsheet do emissor (recomendado) ou outra base. Usar o justETF como fonte de dados exige verificar os termos de uso deles; hoje ele está previsto só para conferência.
6. **Números reais para a página de transparência:** usuários, assinantes e erros corrigidos. Sem isso, nada de prova social.
7. **Quantas fichas indexar** no começo (2 a 3 mil, recomendado) e aceitar tirar do Google as fichas rasas e os fracionários.
8. **Identidade no Reddit e no TabNews:** postar como fundador, com nome, e se dispor a responder pessoalmente todos os comentários nas primeiras 48 h.
9. **Prazo e ordem:** aceitar que nenhum post sai antes das etapas 1 a 4 estarem prontas.
10. **Depois do lançamento:** decidir se investe no histórico de 5 a 10 anos da CVM e numa ficha de FII completa (esforço G) e se publica um app na Play Store via TWA.

---

**Ressalvas:**
- O Status Invest e o Clube FII bloquearam os testes automáticos.
- As regras dos subreddits vieram de fichas de terceiros (Rankhog, ReplyHey, Thread Otter), porque não foi possível ler o reddit.com diretamente. A existência do r/FIIBrasil não foi verificada.
- Os números do Lighthouse foram medidos numa máquina mais lenta que a do PSI, que estava sem cota.
- A causa do P/VP 0,22 da CTVA é provável, mas não confirmada.
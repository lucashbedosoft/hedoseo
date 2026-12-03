# Post do Hedo Finance, pronto para colar (04/12/2026)

Antes de postar, confira no site PUBLICADO que cada afirmação abaixo é verdade: sem anúncios, IA com 3 perguntas por dia no grátis, fontes e a página /metodologia, PRO a R$ 29,99/mês ou R$ 199,99/ano, garantia de 7 dias, e que a compra de teste liberou o PRO.
Reddit: leia as regras do sub em /about/rules antes. r/SideProject aceita divulgação do próprio projeto; r/investimentos e r/brasil só com aprovação dos moderadores.

---

## Versão em inglês, para r/SideProject

**Título:**
I built an ad-free data site for Brazilian stocks, REITs-like funds (FIIs) and UCITS ETFs, in BRL. Here's where the numbers come from and what I still get wrong

**Corpo:**

I'm the solo developer (Brazil). I'd rather not post my name and photo yet, but I'll answer every comment. Full disclosure: there's a paid plan (BRL 29.99/month or BRL 199.99/year), but the free tier is complete and has zero ads.

**What it is:** a lookup site for stocks (B3 and US), FIIs and ETFs, including Irish/European UCITS ETFs, with values shown in BRL. Stock/fund pages with indicators, rankings, a side-by-side comparison and calculators.

**What it is not:** it's not investment advice. It doesn't recommend assets, forecast prices or promise returns, and I'm not an analyst. Quotes are delayed by about 15 minutes.

**Where the data comes from:** Yahoo Finance and other public sources for quotes and fundamentals, CVM filings for fund and company statements, B3 for dividend data. For UCITS ETFs I checked TER and fund size against justETF for 52 funds; each page shows the source and date, and anything I couldn't verify says "Not verified" instead of a guess. There's a public methodology page with the formulas.

**What I fixed today, after comparing pages with other sites:**
- one large miner showed a P/E of ~410x because I used net income including minority interests; it now uses the controlling shareholders' income, like the filings
- the daily "biggest losers" ranking was showing yesterday's close as if it were today's
- big FIIs disappeared from the dividend ranking at the start of each month
- wrong TER on a popular global UCITS ETF
- the same company listed twice (ADR/BDR/local) in rankings

If you find a number that looks wrong, tell me the ticker and the field. I'd rather fix it than have it sit there.

Link: https://hedofinance.com.br

---

## Versão em português, para TabNews (e r/investimentos só se os moderadores aprovarem)

**Título:**
Fiz sozinho um site de dados de ações, FIIs e ETFs UCITS, sem anúncios: de onde vem cada número e o que eu errei

**Corpo:**

Sou o desenvolvedor, projeto solo, feito no Brasil. Prefiro não aparecer com nome e foto por enquanto, mas respondo tudo. Aviso: há um plano pago (R$ 29,99/mês ou R$ 199,99/ano), mas o plano grátis é completo e não tem anúncio nenhum.

**O que é:** um site de consulta de dados de ações da B3 e dos EUA, FIIs e ETFs, inclusive ETFs europeus UCITS, com valores em reais. Fichas com indicadores, rankings, comparador e calculadoras.

**O que não é:** não é recomendação de investimento. O site não indica ativo, não prevê preço e não promete retorno, e eu não sou analista. As cotações têm atraso de cerca de 15 minutos.

**De onde vêm os dados:** Yahoo Finance e outras fontes públicas para cotações e fundamentos, CVM para demonstrações de empresas e fundos, B3 para proventos. Nos ETFs UCITS, conferi TER e patrimônio do fundo contra o justETF em 52 ETFs; a ficha mostra fonte e data, e o que não consegui verificar aparece como "Não verificado", e não como chute. Há uma página pública de metodologia com as fórmulas.

**O que corrigi hoje, depois de comparar fichas com outros sites:**
- uma mineradora grande aparecia com P/L de ~410x porque eu usava o lucro com minoritários; agora uso o atribuído aos controladores, como nas demonstrações
- o ranking diário de maiores quedas mostrava o fechamento de ontem como se fosse de hoje
- FIIs grandes sumiam do ranking de dividendos na virada do mês
- TER errado em um ETF UCITS global muito procurado
- a mesma empresa repetida (ADR, BDR e ação local) nos rankings

Se achar número que parece errado, me diga o ticker e o campo. Prefiro corrigir.

Link: https://hedofinance.com.br

---

## Primeiros comentários (copie e adapte)

**"De onde vem o dado?"**
> Cotação: Yahoo Finance, com ~15 min de atraso. Fundamentos de empresas: demonstrações da CVM. Proventos: B3. A página /metodologia lista cada fórmula, e dá para conferir na mão: P/L é preço ÷ LPA. Sou o desenvolvedor do site, mas a conferência funciona sem ele.

**"Isso é recomendação?"**
> Não. O site não indica ativo nem prevê preço; mostra dados e a fonte. Decisão de investimento é sua ou de um profissional habilitado.

**"Como você ganha dinheiro?"**
> Plano PRO opcional (R$ 29,99/mês). O grátis tem fichas, rankings e comparador, sem anúncio. O PRO vende conveniência (alertas, exportação, histórico, IA sem o limite diário do grátis), não o dado em si.

**"Achei um número errado."**
> Obrigado! Me diga o ticker e o campo que eu confiro e corrijo. Se for bug meu eu aviso aqui quando estiver no ar.

**"Por que não Status Invest ou Investidor10?"**
> São ótimos e eu uso para conferir. O que eu quis fazer diferente: B3, EUA e UCITS no mesmo lugar, em reais, sem anúncio, com a fonte e a data de cada dado.

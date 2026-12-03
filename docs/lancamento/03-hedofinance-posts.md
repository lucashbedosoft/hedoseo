# Hedo Finance: posts prontos (PT e EN)

## Regras deste arquivo (decisão do dono)

1. **Nenhuma linguagem de recomendação.** Proibido nos posts, comentários e respostas: "bom", "ruim", "barato", "caro" (para ativo), "oportunidade", "vale a pena comprar", "melhor ETF", "descontado", "atrativo", "para quem quer renda", "ideal para". Também evite citar um ticker como exemplo positivo. Quando precisar de exemplo, use frases neutras ("a ficha de um FII mostra...") ou um ticker só para mostrar um campo, sempre com "exemplo de como o dado aparece, não é indicação".
2. **Nunca prometer retorno**, nem sugerir ("renda passiva", "independência financeira").
3. **Só falar de dados, ferramentas e transparência de fontes.** O produto é "onde ver os dados e de onde vêm", não "o que fazer com eles".
4. Se alguém pedir opinião ("PETR4 é boa?"), a resposta é a de 04: "Não recomendo nada. Posso mostrar onde ver o dado."
5. **Não poste antes de o site estar limpo.** O plano do Hedo Finance lista termômetro "Otimista", selos "Descontado", Top 10 Bazin pago, IA como "Analista Sênior" e o selo "Conformidade CVM 20". Qualquer um desses no ar contradiz o post e vira o primeiro comentário. Ver checklist 05 (itens do Hedo Finance). **Atualização 03/12/2026:** esses itens já saíram do código (commits 1a98af3, 793de37 e seguintes na branch `claude/cool-lamport-q2f7p8` do Hedo Finance). Falta publicar; depois do deploy, confira no ar antes de postar. Este roteiro não é parecer jurídico, e o dono decidiu não pedir um; o risco continua dele.
6. Aviso do desenvolvedor e do plano pago em todo post.

Fatos que podem ser usados (conferir no site antes): zero anúncios; plano grátis com IA de 3 perguntas por dia; PRO R$ 29,99/mês ou R$ 199,99/ano com garantia de 7 dias; cotações com atraso de 15 minutos; fontes públicas (Yahoo Finance, B3, CVM); TER e AUM de 52 ETFs UCITS conferidos no justETF, com a data e a fonte na ficha. A IA do PRO tem teto diário alto (500 por padrão), então escreva "limite diário alto", não "ilimitado". Se o dono quiser dizer "ilimitado", o texto ou o código muda antes.

Peça de ouro: fonte, data e como o leitor confere sozinho. É isso que o Reddit premia.

---

## Post A (PT): bastidor, "fiz sozinho"

**Título TabNews:**
Fiz sozinho um portal de dados de B3, EUA e ETFs UCITS sem anúncios: de onde vem cada número e onde ainda erro

**Título r/SideProject:**
Projeto solo: portal de dados de ações, FIIs e ETFs (B3, EUA e UCITS), sem anúncios. Mostro as fontes e o que ainda está errado

**Corpo:**

Sou o desenvolvedor, projeto solo, feito no Brasil. Prefiro não aparecer com nome e foto por enquanto, mas respondo tudo aqui. Aviso: há um plano pago (R$ 29,99/mês ou R$ 199,99/ano) e o link está no fim.

**O que é.** Um site para consultar dados de ações da B3 e dos EUA, FIIs e ETFs, inclusive ETFs europeus UCITS, com valores em reais. É uma ferramenta de consulta: ficha com indicadores, rankings, comparador e calculadoras. **Não é recomendação de investimento, não indico ativo e não prometo retorno.** Eu não sou analista e o site não diz o que comprar.

**Por que fiz.** [ESCREVA 2 FRASES SUAS e verdadeiras, ex.: "investo em B3 e UCITS e queria ver os dois num lugar só, em reais". Se não for verdade, não escreva.]

**De onde vêm os dados.** Cotações e fundamentos: Yahoo Finance e outras fontes públicas; FIIs: informes da CVM e B3; proventos: B3. As cotações têm atraso de 15 minutos. Para ETFs UCITS, TER e patrimônio do fundo foram conferidos contra o justETF em 52 ETFs, e a ficha mostra a fonte. [CONFERIR cada fonte listada contra a página de metodologia/rodapé do site publicado e ajuste esta lista.]

**Onde eu errei (e corrigi ou estou corrigindo).** Comparei fichas com o Investidor10 e achei divergências minhas [CONFIRA quantas fichas você comparou antes de citar número]: [LISTE só o que for verdade e conferido, por exemplo: "P/L diferente entre o HTML e a tela depois de carregar", "FIIs grandes sumindo do ranking na virada do mês", "TER de um ETF errado"]. [CONFERIR: marque "corrigido" só se estiver no site publicado.] Se achar outra, me diga qual ticker e qual campo.

**O que é grátis.** Fichas, rankings e comparador, sem anúncio nenhum. A IA responde 3 perguntas por dia no plano grátis (ela explica dados do site, não dá recomendação). O PRO tem limite diário alto de perguntas, [CONFIRA a lista real do PRO no site: alertas, exportação, histórico, carteira multimoeda]. Garantia de 7 dias.

**O que o site não faz.** Não recomenda ativos, não prevê preço, não calcula imposto de renda individual (isso depende da sua situação; fale com um contador) e não é tempo real. Sou uma pessoa só, e tem bug.

Link: https://hedofinance.com.br

---

## Post B (PT): valor, "de onde vem cada número e como conferir"

**Título:**
Como conferir sozinho os números de um FII ou ETF: de onde vêm, o que significam e onde o meu site erra

**Variante com UCITS e imposto retido (para r/investimentos e r/brasil, só com aprovação dos mods):**
UCITS irlandês e imposto retido: como ler esses campos em reais, com a fonte de cada um (não é recomendação)

**Corpo (versão principal):**

Sou o desenvolvedor do Hedo Finance (solo, Brasil). Há plano pago, mas este post é para quem quer conferir dados por conta própria, com ou sem o meu site. Nada aqui é recomendação de investimento.

**1. Cotação.** Vem do Yahoo Finance e tem atraso de 15 minutos. Para conferir, abra o mesmo ticker na B3 ou na corretora.

**2. Indicadores como P/L e P/VP.** A conta é preço dividido por lucro por ação (P/L) e por valor patrimonial por ação (P/VP). Confira você mesmo: pegue o preço, o LPA ou VPA que a ficha mostra e divida. Se o resultado diferir mais de 1% do que a ficha mostra, é bug meu e eu quero saber. [CONFERIR: só afirme "1%" se o teste da Etapa 1 do plano existe e passa.]

**3. FIIs.** Patrimônio, número de cotistas e vacância vêm do informe mensal da CVM. Liquidez: a média diária em reais, não em cotas (já me enganei com isso antes). [CONFERIR se corrigido.]

**4. Dividendos e JCP.** O site separa dividendo e JCP porque o tratamento do imposto é diferente. O dado de provento vem da B3. Como cada pessoa é tributada depende da situação dela; este post não diz o que fazer.

**5. ETFs UCITS (irlandeses e europeus).** TER e patrimônio do fundo estão conferidos contra o justETF em 52 ETFs, com data e fonte na ficha. A política de distribuição (acumulação ou distribuição) está no prospecto do emissor. O imposto retido no exterior aparece em reais como informação, com a fonte. [CONFERIR exatamente o que o site mostra hoje antes de escrever isto.] Não digo qual é melhor para você.

**6. Onde eu ainda erro.** [LISTA REAL, curta e honesta, e o que está sendo corrigido.]

Se quiser ver tudo numa tela: https://hedofinance.com.br (grátis, sem anúncios; plano PRO opcional). Se achar número errado, comente o ticker e o campo.

---

## Comentário-padrão (PT)

**Quando perguntam de onde vem um dado:**

> A cotação vem do [fonte] com atraso de 15 min. [Indicador] é [fórmula]. Dá para conferir assim: [passo a passo]. Aviso: sou o desenvolvedor do Hedo Finance, que mostra esse dado; a conferência funciona sem o meu site. Se divergir do que você vê, me diga o ticker e o campo.

**Quando pedem opinião ou recomendação:**

> Eu não recomendo ativos e o site também não. Posso te mostrar onde ver o dado (ex.: o campo X na ficha). Decisão de investimento é com você ou com um profissional habilitado.

**Quando pedem retorno ou previsão:** "Não sei, e o site não prevê preço. Mostra dados históricos e fontes."

**Nunca:** dar opinião sobre um ativo, comparar dois ativos dizendo qual é melhor, comentar "ótimo momento", responder sobre imposto individual.

---

# English versions (r/eupersonalfinance etc., only after the UCITS data is verified and /en pages work; never post links in r/investing, r/Bogleheads or r/dividends)

## Post A (EN)

**Title:** Solo project: an ad-free data site for B3, US stocks and UCITS ETFs in BRL. Here is where the numbers come from and what I still get wrong

**Body:**

I'm the developer, solo project, built in Brazil. I'd rather not use my name and photo for now, but I'll answer everything. Full disclosure: there is a paid plan (BRL 29.99/month or 199.99/year, around US$79/year on the English site [CHECK]). Link at the end.

It is a data lookup tool: stock, REIT-like fund (FII) and ETF pages with indicators, rankings, a comparison tool, and values shown in BRL, including Irish and other European UCITS ETFs. **It is not investment advice. I don't recommend any asset and I don't promise returns.**

Sources: quotes and fundamentals come from Yahoo Finance and other public sources, with a 15-minute delay; Brazilian fund data from CVM and B3 filings. For UCITS ETFs, TER and fund size were checked against justETF for 52 ETFs, with source and date on each page. [CHECK list against the live site.]

Where I got it wrong: [REAL LIST, only verified items, and what is fixed]. If you spot a wrong number, tell me the ticker and the field.

Free: no ads at all, plus 3 AI questions per day (the assistant explains the site's data, it does not give recommendations). Paid PRO has a high daily AI limit and [REAL LIST]. 7-day guarantee.

What it does not do: no recommendations, no price forecasts, no personal tax calculation, not real time. It's one person, so there are bugs.

Link: https://hedofinance.com.br/en [CHECK the real EN URL and that /en/plans does not return 404]

## Post B (EN)

**Title:** How to check a UCITS ETF's TER and fund size yourself, and how I show them in BRL (not advice)

**Body:**

I'm the developer of Hedo Finance (solo, Brazil; paid plan exists). This is about checking data, not what to buy.

1. TER: use the issuer's KID/factsheet. justETF is a good cross-check.
2. Fund size (AUM): the issuer's factsheet; it changes daily, so look at the date.
3. Distribution policy: accumulating or distributing, in the prospectus.
4. Showing it in BRL: the conversion uses [SOURCE of exchange rate, CHECK].
5. Withholding tax shown is the rate the source reports, as information only. Your own tax depends on where you are tax resident; talk to an accountant.

Where my own pages were wrong: [REAL LIST]. Link if you want to compare: https://hedofinance.com.br/en (free, no ads).

## Standard comment (EN)

> [Direct answer about where the number comes from and how to verify it.] Disclosure: I'm the developer of Hedo Finance, which shows this data; the check works without it. I don't give recommendations.

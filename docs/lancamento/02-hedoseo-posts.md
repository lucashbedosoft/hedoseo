# Hedoseo: posts prontos (PT e EN)

Como usar: copie o texto, troque o que está em [COLCHETES], leia em voz alta uma vez e tire qualquer frase que não soaria natural dita por você. Antes de postar, confira cada afirmação com o site publicado (itens marcados [CONFERIR]). Se algo não for mais verdade, corte a frase. Nunca cole números que você não conferiu.

Regras de ouro: link só no fim; avisar que é seu; avisar que há plano pago; responder todos os comentários; não postar o mesmo texto em dois lugares no mesmo dia (cada versão abaixo tem abertura própria).

---

## Post A (PT): bastidor, "fiz sozinho" (TabNews, r/SideProject, Showoff Saturday)

**Título para TabNews:**
Fiz sozinho um auditor de SEO técnico em português e testei em 16 sites reais: o que ele acerta e onde ainda erra

**Título para r/SideProject:**
Projeto solo: um auditor de SEO técnico em português. Testei em 16 sites reais e conferi cada achado

**Corpo:**

Sou o desenvolvedor, projeto solo, feito no Brasil. Prefiro não aparecer com nome e foto por enquanto, mas respondo tudo aqui. Aviso de cara: a ferramenta tem plano pago, e o link está no fim.

**O que é.** A Hedoseo visita as páginas públicas de um site como um robô de busca: lê o robots.txt e o sitemap, segue os links internos até o limite de páginas e roda as verificações técnicas em cada página (indexação, títulos e descrições, links quebrados, imagens, velocidade, HTTPS, dados estruturados, acesso dos robôs de IA). Entrega um relatório com as páginas afetadas e o que fazer.

**Por que fiz.** [ESCREVA 2 FRASES SUAS e verdadeiras: o que te irritava nas ferramentas existentes. Ex.: "as boas custam em dólar e o relatório vem todo em inglês". Se não for verdade para você, não escreva.]

**O que ela NÃO faz** (isto importa mais do que o que faz):
- Não promete posição no Google. SEO técnico é a base; posição depende de conteúdo, links e concorrência.
- Não vê o seu tráfego real. Não se conecta ao Search Console nem ao Analytics. Tudo o que sabe vem das páginas públicas.
- Não consulta o ChatGPT nem outras IAs. A parte de GEO só verifica se os robôs de IA (GPTBot, ClaudeBot etc.) conseguem entrar e ler o site.
- Não mexe no site. A correção pronta (nos planos pagos) é um código para colar, não uma alteração automática.
- Em sites grandes, só olha as primeiras páginas, até o limite do plano. A nota vale só para as páginas rastreadas.
- Sem os seus números, não mostra valor em reais perdido. Mostra impacto alto, médio ou baixo. [CONFERIR: o site publicado já está assim; /sobre diz isso]

**Como a nota é calculada.** Cada área (indexação, títulos, links, velocidade, segurança etc.) começa com 100 pontos. Cada problema tira pontos da área: mais se for grave, mais se atingir muitas páginas. A nota geral é a média das áreas, com peso maior para o que impede o Google de achar o site. Um problema crítico põe um teto na nota. Dicas (boas práticas sem efeito comprovado no ranking) aparecem, mas não tiram pontos. Os pesos mudam conforme eu aprendo.

**Como testei.** Rodei em 16 sites reais (lojas, blogs, sites de documentação, WordPress, Shopify, Wix, Next.js) e conferi cada problema apontado à mão, com curl e navegador. Achei falsos positivos meus. Exemplos: um arquivo que responde 404 a uma requisição HEAD e 200 a GET aparecia como "imagem quebrada" em sites como Vercel e Ahrefs; sites com redirecionamento por idioma geravam alertas falsos. [CONFERIR: só escreva que está corrigido para o que estiver corrigido no código publicado; senão diga "estou corrigindo".] Ainda erro: se achar um falso positivo, me conte e eu corrijo.

**O que é grátis de verdade.** [CONFERIR contra o site publicado] Dá para rodar a auditoria sem criar conta. Plano grátis: 5 auditorias por mês, até 25 páginas, 1 site. Planos pagos: Starter R$ 50/mês, Pro R$ 127/mês, Agência R$ 297/mês (anual mais barato). O que o pago acrescenta: mais páginas, reauditoria semanal com alerta por e-mail e a correção pronta com os dados do seu site. Pagamento por Pix ou cartão.

**O que eu queria de vocês.** Rodem no site de vocês e me digam o que está errado ou injusto. Quanto mais específico o erro (URL, o que a ferramenta disse, o que é verdade), mais rápido eu corrijo.

Link: https://hedoseo.com.br [use sem parâmetro de rastreio nos subs que proíbem; no TabNews pode]

**Notas por canal**
- TabNews: use a tag de pitch/divulgação e deixe a parte técnica (como o rastreador funciona, o caso do HEAD/GET) com um parágrafo a mais. É o que o TabNews exige: ensinar como foi feito.
- r/SideProject: acrescente 2 ou 3 prints (resultado de uma auditoria, relatório) e a stack em uma linha [CONFIRA com o repositório: Next.js, Supabase, Vercel]. Troque a abertura para não ser cópia do TabNews.
- Showoff Saturday (r/webdev): versão curta de 6 a 8 linhas com foco técnico:

> Showoff Saturday. Sou o desenvolvedor (projeto solo). Fiz um auditor de SEO técnico em PT e conferi à mão cada achado em 16 sites reais. Aprendi na prática que HEAD e GET não respondem igual em muito CDN (HEAD 404, GET 200 virava "imagem quebrada"). Ele não promete ranking, não vê tráfego e não mexe no site. Há plano grátis (5 auditorias por mês) e planos pagos. Se rodar no seu site e achar falso positivo, me avise. Link: https://hedoseo.com.br

---

## Post B (PT): valor, "audite seu site e eu respondo aqui com o que achei"

Use depois do post A, nunca no mesmo sub nas 2 semanas seguintes.

**Título TabNews:**
Mande a URL do seu site: eu rodo a auditoria e respondo aqui com o que achei (e o que a ferramenta errou)

**Título curto para thread semanal (r/SaaS, r/startups):**
Hedoseo (SEO técnico em PT). Rodo uma auditoria no seu site e respondo aqui, sem cadastro

**Corpo:**

Sou o desenvolvedor da Hedoseo (projeto solo, Brasil). Tem plano pago, mas esta oferta não exige nada: comente a URL do seu site e eu rodo a auditoria e respondo aqui, em público ou por mensagem, com os 3 a 5 problemas que eu acho que valem a pena corrigir primeiro.

Como vou fazer:
- Rodo a ferramenta e depois **leio o resultado e confiro à mão** antes de responder. Se algum achado for falso positivo, eu digo e anoto o bug.
- Digo também o que a ferramenta não consegue ver (tráfego, posição, conteúdo, links externos).
- Sites grandes: ela olha só as primeiras páginas. Vou avisar quanto foi analisado.

Limites honestos: respondo até [N] sites por dia e pode levar algumas horas. Não faço consultoria nem garanto aumento de posição. Se o seu site for de cliente, peça permissão antes.

Se preferir rodar você mesmo: https://hedoseo.com.br (5 auditorias grátis por mês).

**Resposta para quem comentar a URL (modelo):**

> Rodei em [URL] ([N] páginas analisadas, nota [X]/100). O que eu corrigiria primeiro: 1) [problema + onde + por quê, 1 linha]. 2) ... 3) ... Falso positivo que eu acho: [se houver]. Fora do alcance da ferramenta: [o que não vê]. Se quiser o relatório completo, está em [link do relatório público ou "posso mandar por mensagem"]. Se algo estiver errado, me avise.

Antes de oferecer isso, confirme: existe como gerar link público de relatório? Se não existir, envie print ou o texto por mensagem. [CONFERIR]

---

## Comentário-padrão (PT) para responder dúvidas sem parecer spam

Regras: responda primeiro a pergunta, com informação útil que valha sem a ferramenta. Só cite a Hedoseo se a pessoa pedir ou se for realmente a resposta. Sempre se identifique.

**Quando a pessoa descreve um problema de SEO técnico:**

> [Resposta direta ao problema, 3 a 6 linhas, com o passo a passo.] Dá para conferir isso manualmente com [ferramenta gratuita do Google, ex.: Search Console > Inspeção de URL ou o relatório de páginas]. Aviso: faço a Hedoseo, uma ferramenta que faz esse tipo de verificação, mas a resposta acima vale sem ela.

**Quando a pessoa pergunta "que ferramenta usar?":**

> Depende do que você precisa. Para ver como o Google enxerga seu site, o Search Console é indispensável e grátis. Para rastrear o site inteiro, o Screaming Frog (grátis até 500 URLs) é o padrão. Eu faço a Hedoseo (sou o desenvolvedor, tem plano pago), pensada para quem quer um relatório em português e a correção pronta; não substitui o Search Console. Se quiser, rodo no seu site e te digo o que achei.

**Quando a pessoa agradece ou elogia:** "Obrigado. Se encontrar algo errado no relatório, me avise que eu corrijo."

**Nunca:** colar o mesmo comentário em vários threads; responder tudo com o link; esconder que é seu.

---

# English versions (only after the /en pages are checked: og:image, links, pricing in the right currency)

Note: the English site charges in the currency shown on /en/pricing. Check the price text before posting. Prices below are in BRL because that is what the plans file defines. [CHECK: use the USD price if /en/pricing shows one.]

## Post A (EN): behind the scenes, "I built it alone"

**Title:** I built a technical SEO auditor solo, tested it on 16 real sites and checked every finding by hand. Here is what it gets right and where it still fails

**Body:**

I'm the developer: solo project, built in Brazil. I'd rather not put my name and photo out yet, but I'll answer everything here. Full disclosure: it has a paid plan. The link is at the end.

**What it is.** Hedoseo visits a site's public pages like a search bot. It reads robots.txt and the sitemap, follows internal links up to a page limit, and runs technical checks on each page (indexing, titles and descriptions, broken links, images, speed, HTTPS, structured data, whether AI crawlers can read the site). The report lists affected pages and what to do.

**What it does NOT do.**
- It does not promise rankings. Technical SEO is the base; rankings also depend on content, links and competition.
- It does not see your real traffic. No Search Console or Analytics connection.
- It does not query ChatGPT or other AIs. The GEO part only checks whether AI crawlers (GPTBot, ClaudeBot, etc.) are allowed in and can read the content.
- It does not change your site. The ready-made fixes (paid plans) are code you paste.
- On big sites it only looks at the first pages, up to the plan's limit, and the score only covers those pages.
- Without your own numbers it shows no money-lost figure, only high/medium/low impact. [CHECK that the published site does this]

**How the score works.** Each area starts at 100 points. Every issue takes points from its area, more if it is severe or hits many pages. The overall score is the average of the areas, weighted toward what stops Google from finding the site. A critical issue caps the score. Tips (good practices with no proven ranking effect) are shown but cost no points.

**How I tested it.** I ran it on 16 real sites (shops, blogs, docs sites, WordPress, Shopify, Wix, Next.js) and checked each reported issue by hand. I found my own false positives. For example, a file that returns 404 to HEAD and 200 to GET showed up as a "broken image" on sites like Vercel and Ahrefs. [CHECK: only say fixed what is fixed in the deployed code.] It still makes mistakes. If you find a false positive, tell me and I'll fix it.

**What is actually free.** [CHECK against the live site] You can run an audit without an account. Free plan: 5 audits a month, up to 25 pages, 1 site. Paid plans add more pages, weekly re-audits with email alerts and ready-made fixes using your site's data.

What I'd like: run it on your site and tell me what is wrong or unfair. The more specific (URL, what it said, what is true), the faster I fix it.

Link: https://hedoseo.com.br/en [CHECK the real EN URL]

## Post B (EN): value, "send me your URL"

**Title:** Drop your URL and I'll run a technical SEO audit and reply here with what I found (including what the tool got wrong)

**Body:**

I'm the developer of Hedoseo (solo, Brazil). It has a paid plan, but this offer needs nothing from you: comment your site's URL and I'll run the audit, read the result, check the findings by hand and reply with the 3 to 5 issues I'd fix first. If a finding is a false positive, I'll say so and log the bug.

Limits: I'll do up to [N] sites a day, it may take a few hours, and I don't do consulting or promise ranking gains. The tool can't see your traffic, content quality or backlinks. Big sites: it only crawls the first pages, and I'll tell you how many.

If you'd rather run it yourself: https://hedoseo.com.br/en (free plan, 5 audits a month).

## Standard comment (EN)

> [Direct answer to the question, 3 to 6 lines, step by step.] You can check this manually with [free Google tool]. Disclosure: I make Hedoseo, which automates this kind of check, but the answer above works without it.

> Depends on what you need. Search Console is essential and free. For a full crawl, Screaming Frog (free up to 500 URLs) is the standard. I build Hedoseo (I'm the developer, it has a paid plan), aimed at people who want a report in Portuguese with ready fixes; it doesn't replace Search Console. Happy to run it on your site and tell you what I found.

Regra em inglês: no r/SEO e no r/bigseo, nunca com link; só com permissão dos mods.

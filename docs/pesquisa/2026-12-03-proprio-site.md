# Hedoseo: auditoria do próprio site (hedoseo.com.br e /en), 03/12/2026

## Resumo

- O site no ar está igual ao código atual (HEAD `5f1861a`). Comparei as 51 URLs entre localhost:3000 e produção: title, description, canonical, hreflang, H1, OG, JSON-LD e links. Não há nenhuma diferença. O `landing.html`, o `landing-en.html` e o `llms.txt` têm o mesmo md5 no repositório e no ar.
- Pontos fortes que já dá para mostrar:
  - hreflang 100% recíproco nas 32 URLs do sitemap, com autorreferência e x-default.
  - Todas as URLs do sitemap respondem 200, todas as canonicals apontam para a própria página e as variantes com parâmetro apontam para a URL limpa.
  - 0 links quebrados entre 53 links únicos, incluindo os 6 checkouts da Kiwify. Nenhum link interno passa por redirecionamento.
  - Performance no desktop é 100 em todas as páginas. CLS é 0 em todas as páginas, exceto no 404 em inglês.
  - A home pesa 209 KB em 9 requisições.
  - HSTS com preload, XFO, nosniff, Referrer-Policy e Permissions-Policy estão presentes.
  - O JSON-LD bate com `src/lib/billing/plans.ts`: Starter 50.00/390, Pro 127.00/990, Agência 297.00/1990, em BRL.
- Ainda não está "1000% certo". Três problemas aparecem logo que alguém testa:
  1. No Lighthouse/PSI, a página de preços tira SEO 91 por "sem meta description", e o validador W3C mostra 28 erros nela.
  2. O próprio Hedoseo dá ao site 92 (PT) e 87 (EN), com "perda de R$ 50–190/mês" e "o Starter compensa". Parte disso é problema real. Outra parte são falsos positivos da ferramenta.
  3. O User-Agent do robô aponta para `https://hedoseo.com.br/bot`, que dá 404.

## Tabela de achados (ordenada pelo constrangimento num post no Reddit)

| # | Gravidade | Onde | Evidência | Correção |
|---|---|---|---|---|
| 1 | Crítica | `/precos`, `/en/pricing`, `/entrar` (páginas dinâmicas) | O `<title>`, a meta description, a canonical, o hreflang e o OG saem no `<body>` do HTML cru, depois de `</head>`. Isso vale para UA de Chrome, Googlebot, Screaming Frog e AhrefsSiteAudit. Só os UAs da lista `htmlLimitedBots` do Next (redditbot, Twitterbot, facebookexternalhit…) recebem tudo no head. Com isso, o Lighthouse 12 dá **SEO 91, "Document does not have a meta description"** no mobile e no desktop. O W3C mostra **28 erros** em /precos ("head is missing title", "meta name not allowed", "link must not appear in body"). O comentário em `src/lib/crawler/parse.ts:190` diz que o Googlebot recebe no head, mas isso é falso: testei e ele recebe no body. | Em `next.config.ts`, colocar `htmlLimitedBots: /.*/` (opção existe no Next 15.5.29) para sempre mandar os metadados no head. Opcional: deixar /precos e /en/pricing estáticas, tirando o `force-dynamic` e `getCurrentUser` do servidor e lendo `?ciclo` no cliente. |
| 2 | Crítica | Auditoria Hedoseo do próprio site | No PT: nota **92**, 2 warnings, "perda estimada R$ 50–150/mês", "o plano Starter (R$ 50/mês) compensa". No EN: nota **87** (indexabilidade 80) e "R$ 60–190/mês". Um print disso no Reddit é munição. | Corrigir os itens #4, #5, #6, #8, #13, #15 e #16 e os falsos positivos #3 e #7. Depois rodar de novo até sair 100 sem warnings. |
| 3 | Alta (bug da ferramenta, afeta qualquer site) | `src/lib/checks/indexing-extra.ts:40` (`withHreflang`), `indexability.ts:49` | Em `/en/pricing?cycle=annual` o tool acusa "hreflang sem a própria página" e "sem link de volta" (warnings) e "canonical aponta para outra URL". A página tem canonical para `/en/pricing`, que tem hreflang perfeito. O Google ignora hreflang em URL não canônica. Só isso derrubou a indexabilidade de 98 para 80. Um SEO experiente percebe na hora. | Em `withHreflang`, considerar só páginas com `!p.canonical \|\| p.canonical === p.url`. Em `canonical-points-elsewhere`, ignorar variantes com query cuja canonical é a mesma URL sem parâmetros e responde 200 indexável. |
| 4 | Alta (Reddit em inglês) | `/en` e todas as páginas EN | A imagem OG é uma só e está em português ("O que trava seu site no Google, e a correção pronta"), usada em `/en`, `/en/pricing` e `/en/about`, com alt em inglês (`public/landing-en.html:19,26`). Um post em subreddit gringo mostra prévia em PT. | Criar `og-en.jpg` e usar nas páginas EN. Criar `src/app/(en)/en/guides/[slug]/opengraph-image.tsx` igual ao PT. |
| 5 | Alta | 9 páginas EN: `/en/guides`, `/en/audit`, `/en/terms`, `/en/privacy` e os 6 guias EN; social 88 | Sem `og:image`. As 4 primeiras também estão sem `og:type`, `og:site_name` e (exceto /en/audit) `og:locale`. Muitas páginas PT (`/auditoria`, `/guia`, `/sobre`, guias) estão sem `og:locale` e `og:site_name`. Causa: o `openGraph` da página substitui o do layout por inteiro, sem merge profundo (`en/guides/page.tsx:16`, `en/terms/page.tsx:12`, `en/audit/layout.tsx:15`, `en/guides/[slug]/page.tsx:27`). | Criar um helper `ogBase(lang)` com images, type, siteName e locale, e espalhar em todo `openGraph` de página: `{ ...ogBase("en"), url, title }`. |
| 6 | Alta (webmasters veem nos logs) | `src/lib/crawler/types.ts:288` | O UA é `Hedoseo-Bot/0.1 (+https://hedoseo.com.br/bot)`, e `/bot` responde **404**. | Criar `/bot` (e `/en/bot`) explicando o robô, o token do robots.txt, a frequência e como bloquear. |
| 7 | Alta (credibilidade da ferramenta) | `slow-ttfb`, `src/lib/crawler/fetch.ts:58-76` | Acusa "Servidor lento (>800 ms)" em /auditoria, /precos, /entrar e /en/pricing. Não se reproduz: medindo com o próprio `fetchUrl`, o TTFB fica entre 43 e 440 ms em sequência e entre 136 e 292 ms em paralelo, e o Lighthouse dá ~100 ms. O cronômetro começa antes do `assertPublicHost` (conta o DNS) e não reinicia a cada redirect. O teste usa uma única amostra, sob concorrência, e não mostra os ms medidos. | Iniciar o timer depois do DNS e reiniciar a cada salto. Medir de novo, em sequência, as URLs acima do limite (mediana de 3). Mostrar o valor medido no relatório. |
| 8 | Média-alta | Correção pronta para og:image (`src/lib/fixes/extra.ts:102-117`) | No próprio site, sugere `og:image` = `https://hedoseo.com.br/og.png` (só existe por um 308; em outros sites daria 404). Põe `og:locale` pt_BR em páginas EN, porque usa o idioma do relatório e não o da página. Põe `og:type` article em /en/terms. Ignora o `twitter:image` que já existe. | Reaproveitar `twitter:image` quando houver; não inventar `/og.png` (deixar um placeholder explícito); pegar o locale do `<html lang>`; usar `article` só se a página tiver schema Article ou `article:published_time`. |
| 9 | Média | Mobile PSI (Lighthouse 12, Moto G simulado) | `/precos` 92, `/en/audit` 94, `/en/pricing` 94, `/guia/auditoria-de-seo` 94, `/auditoria` 95. O LCP fica em 2,7–2,8 s (amarelo), quase todo "element render delay". O motivo é que o H1 e o `p.sub` do hero começam com `opacity:0` (`.hp.js [data-fx]`, `src/components/hedo/hedo.css:259-260`) e só aparecem depois da hidratação, com 1,1 s de transição e atraso. | Não animar o elemento de LCP (H1 e subtítulo do hero). Outra opção: animação só em CSS, sem começar em opacity 0. |
| 10 | Média | Home `/` e `/en` no mobile | Dois canvas animados (mesh e globo) mantêm a thread principal ocupada por 4–10 s. Em 6 rodadas, uma deu **Perf 70** (TBT 2.750 ms) em `/en`; as outras deram 97–99. A nota do PSI pode oscilar justo quando alguém testar. | Desenhar o primeiro quadro estático e só animar depois do load, com `requestIdleCallback` ou na primeira interação. Reduzir FPS no mobile. |
| 11 | Média | Todos os guias PT/EN e o 404 EN | Erro vermelho no console: `404 https://hedoseo.com.br/?_rsc=…` (e `/en?_rsc=…`), porque o `<Link>` tenta buscar a home, que é HTML estático, como rota React. Best Practices cai para 96. Está em `src/app/(pt)/guia/[slug]/page.tsx:85`, `src/app/(en)/en/guides/[slug]/page.tsx:84` e `src/app/(en)/en/not-found.tsx:25`. O `Shell.tsx` já avisa disso em comentário. | Trocar por `<a href>` nesses três lugares. |
| 12 | Média | Acessibilidade | Desktop `/` e `/en`: Lighthouse A **97**. O axe mostra 20 nós com contraste de **1,56–2,23:1** nos passos esmaecidos (#453d2e, #3a3732 e #504e49 sobre #141311). Guias no mobile: A **96**, porque o link "Guias" do breadcrumb tem 34×21,6 px (mínimo 24×24). `/precos`, `/auditoria` e `/en/pricing` não têm skip link (as outras páginas têm). W3C da home: `aria-label` em `<pre>` (`landing.html:793`) e `role="tab"` sem `role="tabpanel"` (`:787-790`). /precos tem `aria-label` em `<span>` "Não incluso" (4×). | Passos inativos com no mínimo 4,5:1 (3:1 para texto grande). Breadcrumb com padding. Skip link no chrome "hedo". Trocar o `aria-label` por `role="region"` ou por um `aria-labelledby` válido, e adicionar `role="tabpanel"` com `aria-controls`. Pôr o "Não incluso" em texto `sr-only`. |
| 13 | Média | `/auditoria` e `/en/audit` (thin-content, low-text-ratio) | 151 e 138 palavras na página que mira "auditoria de SEO grátis", a palavra-chave principal. A home (1.227 palavras) disputa o mesmo termo no title. | Pôr de 300 a 600 palavras abaixo do formulário: o que verifica, exemplo de relatório e FAQ. Decidir qual URL é a principal para o termo. |
| 14 | Média-baixa | JSON-LD `SoftwareApplication` (home, /en, /precos, /en/pricing) | O Rich Results Test do Google acusa erro em Software App sem `aggregateRating` ou `review`. O Schema.org Validator passa. | **Não** inventar nota. Aceitar o aviso ou trocar por WebSite + Organization + Offer. |
| 15 | Média-baixa | 404 em inglês (`/en/qualquer-coisa`) | O status 404 está certo e a página aparece bem no navegador. Porém o HTML cru vem como `<html id="__next_error__">`: sem `lang`, sem conteúdo e com 2 `meta robots`. Depois da hidratação, a aba mostra "Free SEO and GEO audit in seconds \| Hedoseo" em vez de "Page not found". No mobile, CLS 0,18. | Investigar o `notFound()` no catch-all `src/app/(en)/en/[...rest]/page.tsx`. O 404 em PT está correto. |
| 16 | Baixa (o tool acusa o próprio site) | 15 guias com FAQPage | `schema-deprecated`: a ferramenta diz que FAQ não gera mais rich result, mas o próprio site usa. | Tirar o FAQPage dos guias, ou rebaixar o check para informativo, sem pesar na nota. |
| 17 | Baixa | `/precos` (169 caracteres) e `/en` (166) | Meta description longa, e a própria auditoria aponta. | Reduzir para ≤155 caracteres. |
| 18 | Baixa | Segurança | Sem CSP (o tool acusa). `x-powered-by: Next.js` exposto. Sem `/.well-known/security.txt`. | CSP (pode começar em Report-Only), `poweredByHeader: false`, criar security.txt. |
| 19 | Baixa | Organization schema | Sem `sameAs` (o tool acusa). | Adicionar os perfis oficiais quando existirem. |
| 20 | Baixa (falso positivo prático) | `noindex-linked-internally` | Acusa `/entrar?next=/painel` porque o link "Entrar" está no menu de todas as páginas. É o padrão normal. | No check, ignorar URLs de login e conta. |
| 21 | Baixa | `/painel` e `/en/dashboard` | O title fica "Painel — Hedoseo \| Hedoseo", com a marca duplicada (`painel/layout.tsx:5`, `en/dashboard/layout.tsx:5`). | Usar `title: "Painel"`. |
| 22 | Baixa | Textos EN e preços | `landing-en.html` diz "by Pix or card"; `/en/pricing` diz "by card". O card do Pro diz "Tudo do Starter" e "200 auditorias/mês", enquanto o Starter diz "ilimitadas". O texto mais abaixo explica, mas a comparação direta chama atenção. | Harmonizar os textos. |
| 23 | Baixa | sitemap.xml, robots.txt, llms.txt | Só 18 de 32 URLs têm `lastmod` (a home, as páginas fixas e as EN não têm). `Host:` no robots.txt não é padrão (o Google ignora). O llms.txt só lista as páginas PT. | Colocar `lastModified` nas páginas fixas, remover `host` de `robots.ts` e adicionar a seção EN no llms.txt. |
| 24 | Baixa | Cache e redirecionamentos | `/precos`, `/en/pricing` e `/entrar` são `no-store` e dão MISS sempre (~200 ms contra ~40 ms das estáticas). `http://www` chega à versão final em 2 saltos. | Deixar estáticas (ver #1). O redirect www pode ser feito direto no Vercel. |
| 25 | Info | Peso | As 3 fontes woff2 somam ~180 KB, 86% dos 209 KB da home. Nas páginas Next, o JS fica em ~120–127 KB. Lighthouse aponta 20 KB de JS sem uso e 12 KB de polyfills legados. | Fazer subset das fontes Fraunces (normal e itálico). |

## 1. Auditoria Hedoseo: cada item e se é real

| Item | PT | EN | Veredito |
|---|---|---|---|
| og-image-missing (warning) | 10 | 9 | **Real** (#5) |
| slow-ttfb (warning) | 3 | 4 | **Não se reproduz**; problema de medição (#7) |
| hreflang-no-self / no-return (warning) | – | 1+1 | **Falso positivo** (#3) |
| canonical-points-elsewhere | – | 1 | Comportamento esperado (#3) |
| schema-deprecated | 15 | 14 | Real, mas é escolha de design; contradiz a ferramenta (#16) |
| og-type-missing | 4 | 4 | **Real** (#5) |
| low-text-ratio | 3 | 3 | Tecnicamente verdade; tem pouco peso para ranking |
| meta-description-length | 2 | 2 | **Real** (#17) |
| thin-content | 2 | 2 | **Real**, e importa para ranquear (#13) |
| noindex-linked-internally | 1 | 1 | Falso positivo prático (#20) |
| no-csp | 1 | 1 | Real (#18) |
| schema-org-no-sameas | 1 | 1 | Real (#19) |

GEO deu 100 nas duas versões.

A auditoria não pega o #1 (metadados no body). O `parse.ts` trata o streaming do Next como inofensivo, mas o PSI reprova. Vale como check novo para sites em Next.

## 2. PageSpeed

A API do PSI respondeu 429 (cota diária esgotada) no mobile e no desktop. Rodei então o Lighthouse 12 com Chrome 158 no site ao vivo, com a mesma emulação do PSI:

| Página | Mobile P/A/BP/SEO | LCP mobile | TBT | Desktop P/A/BP/SEO | Peso / req |
|---|---|---|---|---|---|
| / | 97–99/100/100/100 | 2,0 s | 0–140 ms | 100/**97**/100/100 | 209 KB / 9 |
| /en | 98–99 (1×**70**)/100/100/100 | 2,0 s | 10–2.750 ms | 100/**97**/100/100 | 209 KB / 9 |
| /precos | **92**/100/100/**91** | 2,7 s | 240 ms | 100/100/100/**91** | 321–350 KB / 18–27 |
| /en/pricing | 94/100/100/**91** | 2,7 s | 160 ms | 100/100/100/**91** | 321–350 KB |
| /auditoria | 95/100/100/100 | 2,8 s | 120 ms | 100/100/100/100 | 324–338 KB |
| /en/audit | 94/100/100/100 | 2,7 s | 170 ms | 100/100/100/100 | 324–337 KB |
| /guia | 98/100/100/100 | 2,2 s | 90 ms | 100/100/100/100 | 329–364 KB |
| /guia/auditoria-de-seo | 94/**96**/**96**/100 | 2,7 s | 150 ms | 100/100/**96**/100 | 343 KB / 29 |
| /en/guides/seo-audit | 98/**96**/**96**/100 | 2,2 s | 110 ms | 100/100/**96**/100 | 343 KB |
| /sobre | 96/100/100/100 | 2,6 s | 70 ms | 100/100/100/100 | 310–336 KB |
| /entrar | 96/100/100/**91** | 2,2 s | 170 ms | 100/100/100/**91** | 310–353 KB |

- CLS é 0 em todas as páginas, exceto o 404 EN no mobile (0,18).
- O Playwright também mediu ao vivo: LCP de 0,3–1,0 s, sem terceiros e sem imagens pesadas. Cada página carrega 3 fontes (~180 KB) e de 10 a 13 scripts nas páginas Next.

## 3. Validações

- **W3C:**
  - Home PT e EN: 2 erros cada (#12).
  - /precos: 28 erros (#1 e #12).
  - /auditoria, /en/audit, /guia, o guia PT e o EN, /termos: 0 erros, só avisos informativos de barra final.
  - /sobre, /en/pricing, /entrar e os 404 deram 429 no validador. /en/pricing e /entrar têm o mesmo streaming de /precos, conferido no HTML cru.
- **JSON-LD:** os preços batem com plans.ts. A home mostra Starter "50.00" BRL. O anual usa `unitText` "ANN" (detalhe). Ponto de atenção: #14.
- **hreflang e canonicals:** 0 problemas nas 32 URLs. Os alternates do sitemap batem com o head.
- **robots.txt:** válido e libera GPTBot, ClaudeBot, Google-Extended, OAI-SearchBot e PerplexityBot. Bloqueia painel, API e afins.
- **Titles e descriptions:** todos únicos e todos os H1 únicos. Só as duas descriptions longas de #17.
- **404:** real (status 404) em PT e EN, com noindex. Problemas só no EN (#15).
- **Redirecionamentos:** http→https, www→apex e barra final dão 308; `/landing.html` dá 308 para `/`; `/og.png` dá 308 para `/og.jpg`.
- **Imagens OG:** `og.jpg` 1200×630 com 61 KB; OG dinâmica dos guias PT 1200×630, OK. Em EN, ver #4 e #5.
- **Acessibilidade:** o foco aparece em todos os elementos (outline de 2 px dourado) e o input de URL tem label. Restante em #12.

## 4. Ao vivo × código

O site no ar está em dia com o código. Não há nada local sem deploy, e `git status` está limpo. Observação: o ref local `origin/main` (1f01390) está desatualizado; o HEAD tem 36 commits a mais e é ele que está publicado.

## Arquivos de evidência

Todos em `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/`:

- Auditorias Hedoseo:
  - `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/audit-pt.txt.json`
  - `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/audit-en.txt.json`
- Lighthouse (`m_*` = mobile, `d_*` = desktop, `r*` = rodadas repetidas): `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/lh/`
- W3C: `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/w3c/`
- Crawl SEO (ao vivo e local):
  - `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/crawl-live.json`
  - `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/crawl-local.json`
- Playwright + axe: `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/pw-live.json`
- Screenshots: `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/shots/live_*.png`

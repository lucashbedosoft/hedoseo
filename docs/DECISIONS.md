# Decisões e suposições

Registro das escolhas feitas na primeira versão. Itens marcados **[SUPOSIÇÃO]** foram decididos
sem confirmação e merecem revisão.

## Stack
- **Next.js 15 (App Router) + TypeScript + Tailwind 4**: um único projeto serve a UI e a API,
  deploy simples na Vercel, e o mesmo tipo `AuditReport` é usado nos dois lados.
- **cheerio** para parsear HTML (rápido, sem navegador). **zod** para validar entrada da API.
- **vitest** para testes. O teste ponta a ponta sobe um servidor HTTP local com problemas
  conhecidos (`tests/fixture-server.ts`), então não depende da internet.

## Arquitetura
- **Crawl e checks são etapas separadas.** O crawler produz um `CrawlResult` com tudo
  extraído (`PageData`); cada check é uma função pura sobre esse resultado. Isso deixa os
  checks fáceis de testar e de adicionar, e permite rodar os checks de novo sem recrawl.
- **Um check = um tipo de problema = um `Issue.id`.** Checks ficam agrupados por tema em
  `src/lib/checks/*.ts` e registrados em `checks/index.ts`.
- **Um check com bug não derruba a auditoria**: o erro é logado e os demais continuam.
- **Contrato com a UI** em `src/lib/report-types.ts`, acordado com a thread da interface 3D.

## Crawler
- BFS a partir da URL, só no mesmo site (www e sem www contam como o mesmo), respeitando
  robots.txt (regra de maior prefixo, com `*` e `$`, como o Google).
- URLs do sitemap entram na fila depois dos links, para achar páginas órfãs.
- Limites padrão **[SUPOSIÇÃO]**: 30 páginas, profundidade 4, 4 requisições simultâneas,
  10 s por requisição, 45 s de orçamento total, 60 links externos verificados.
  Cabem numa função serverless de 60 s. Sites grandes precisarão de fila (ver próximos passos).
- Links não rastreados são verificados com HEAD e, se o servidor responder mal (403/405/5xx),
  confirmados com GET. 401/403/429 em links externos **não** contam como quebrado
  (muitos sites bloqueiam robôs).
- User-agent `Hedoseo-Bot/0.1` **[SUPOSIÇÃO]**: a página `hedoseo.com.br/bot` citada no UA ainda não existe.

## Auditoria grátis na landing
- **A landing passou a morar neste repositório** (`public/landing.html`, servida em `/` por um
  rewrite no `next.config.ts`). **[SUPOSIÇÃO]**: hedoseo.com.br passa a apontar para o deploy
  deste app na Vercel, no lugar do projeto estático antigo. Assim landing e API ficam na mesma
  origem e não é preciso CORS. Os cabeçalhos do `vercel.json` antigo foram para o `next.config.ts`.
- **O corte do resultado é feito no servidor** (`POST /api/audit/free` → `FreeAuditPreview`):
  o navegador nunca recebe os problemas bloqueados, só a contagem por gravidade.
- **[SUPOSIÇÃO] O que é grátis**: nota geral, nota das 8 categorias, os 3 problemas mais urgentes
  com descrição, correção, número de páginas afetadas e uma URL de exemplo. Bloqueado: os demais
  problemas e a lista completa de URLs.
- **[SUPOSIÇÃO] Rate limit**: 5 análises por IP a cada 10 minutos, em memória. Na Vercel cada
  instância tem a própria memória, então é aproximado; trocar por Redis (ex.: Upstash) depois.
- **[SUPOSIÇÃO] Cadastro**: ainda não há contas nem banco. O botão "Criar conta grátis" envia o
  e-mail para `POST /api/leads`, que só registra no log do servidor, e a tela diz que a pessoa
  entrou na lista de acesso antecipado. Trocar por cadastro real quando houver contas.
- **Pendente**: `POST /api/audit` (relatório completo) continua aberto e sem limite, usado pela
  página provisória `/painel`. Precisa ficar atrás de login antes de divulgar o site.
- O arquivo estático da landing não passa por build; estilos e script ficam inline, como no original.

## Segurança
- **Proteção SSRF**: como o servidor busca URLs digitadas pelo usuário, cada host (inclusive
  em cada redirecionamento) é resolvido por DNS e recusado se apontar para rede interna
  (localhost, 10/8, 172.16/12, 192.168/16, 169.254/16 de metadata de nuvem, IPv6 privado).
  Limitação conhecida: não cobre DNS rebinding entre o lookup e a conexão.
- Corpo de resposta limitado a 5 MB; no máximo 10 redirecionamentos.
- **Falta**: rate limit e login no `/api/audit` completo (a prévia grátis já tem limite por IP).

## Pontuação **[SUPOSIÇÃO]**
- Cada categoria começa em 100. Cada problema desconta crítico 30 / aviso 12 / nota 3,
  metade fixa e metade proporcional à fração de páginas afetadas.
- Nota geral = média ponderada (crawlability e indexability peso 3, structured-data peso 1,
  demais peso 2). Os pesos são um ponto de partida para calibrar com sites reais.

## Limites de conteúdo **[SUPOSIÇÃO]**
- Title 15–60 caracteres, meta description 70–160, conteúdo raso < 200 palavras,
  TTFB lento > 800 ms, HTML pesado > 300 KB.

## Fora desta versão (próximos passos)
1. **Core Web Vitals reais** (LCP, CLS, INP) via PageSpeed Insights API ou Lighthouse;
   hoje só medimos TTFB, tamanho e compressão, que não exigem navegador.
2. **Sites que renderizam no cliente** (SPA): o crawler lê o HTML do servidor, como o
   primeiro passo do Googlebot. Renderização com Playwright fica para depois.
3. **Fila de jobs + progresso em tempo real** (crawls de centenas de páginas, SSE para a UI).
4. ~~Persistência e contas de usuário~~: feito, ver `docs/CONTAS.md`.
5. Checks extras: hreflang, Open Graph, páginas órfãs, conteúdo duplicado, tamanho de imagens,
   redirect http→https, Search Console.
6. Rate limit e cache por domínio.

## Interface 3D
- **Cena 3D única e persistente** (`src/components/ui3d/BackgroundScene.tsx`): um canvas fixo atrás da
  página, com React Three Fiber + drei + postprocessing (bloom). O orbe muda de posição, velocidade e cor
  conforme o estado (`idle` → `scanning` → `report`). A cor no relatório segue o score.
- Iluminação por `Environment` com `Lightformer` gerado localmente, sem baixar HDR de CDN.
- Componentes do relatório isolados em `src/components/report/*` e só dependem de `AuditReport`.
- **[SUPOSIÇÃO]** Se `/api/audit` responder 404 ou a rede falhar, a UI mostra um relatório de exemplo
  (`src/lib/mock-report.ts`) marcado como "dados de exemplo". Erros 400/422/500 aparecem para o usuário.
- **[SUPOSIÇÃO]** Paleta escura violeta/ciano, fontes Inter + Space Grotesk, textos em português.
- Respeita `prefers-reduced-motion` nas animações CSS; a cena 3D ainda não reduz movimento (próximo passo).

## "Conserta pra mim" e perda em R$
- **Cada problema traz `fix`** (`src/lib/fixes/`): passo a passo simples, trechos prontos para
  colar montados com os dados reais do site (título, subtítulos, imagens, links, redirects) e
  **prompts para IA** com a URL, o código que existe hoje e o que deve ficar. Há um prompt por
  destino: editor de código com IA, ChatGPT/painel (WordPress, Shopify...), servidor/hospedagem e
  textos. A plataforma do site (WordPress, Shopify, Wix, Next.js...) é detectada pelo HTML da home.
- Checks sem gerador saem sem `fix`; a `recommendation` continua valendo. Para adicionar, registre
  um gerador em `GENERATORS` com o id do check.
- **Perda em R$** (`src/lib/loss.ts`) é estimativa e a frase da tela diz isso. Premissas padrão
  **[SUPOSIÇÃO]**: 60 visitas/página/mês (mínimo 300), 1,5% de conversão, R$ 150 por cliente; o
  usuário pode mandar os números dele em `business` no POST /api/audit. Impacto de cada check
  **[SUPOSIÇÃO]** está na tabela do arquivo. Problemas não somam a mesma visita duas vezes.
- **Por plano** (`src/lib/plan-features.ts`): Pro e Agência veem tudo; Grátis vê a correção do
  problema mais importante e as demais trancadas (`fix.locked`). A perda em R$ aparece para todos.
  Enquanto o módulo de assinatura não entra, a rota trata todos como Grátis (`CURRENT_PLAN`).
- Próximos passos: alerta da reauditoria semanal com o prompt de correção do problema novo;
  prompts de conteúdo para palavras-chave onde o site não aparece (exige Search Console).

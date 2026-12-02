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

## Planos e assinatura (Mercado Pago)

### Planos (preços e limites em `src/lib/billing/plans.ts`)
| | Grátis | Starter | Pro | Agência |
|---|---|---|---|---|
| Preço mensal | R$ 0 | R$ 49 | R$ 127 | R$ 297 |
| Preço anual à vista | n/a | R$ 390 (33% a menos) | R$ 990 (35% a menos) | não tem |
| Auditorias por mês | 5 | ilimitadas (teto técnico de 100.000) | 200 | 1.000 |
| Páginas por auditoria (teto) | 25 | 250 | 1.000 | 2.500 |
| Sites diferentes por mês | 1 | 1 | 10 | 50 |
| Tempo de crawl / requisições simultâneas | 45 s / 4 | 120 s / 6 | 240 s / 8 | 270 s / 12 |
| Profundidade de links / links verificados | 4 / 60 | 6 / 200 | 8 / 500 | 12 / 1.500 |
| Correções e prompts | 1 melhoria simples (amostra) | todos | todos | todos |
| Reauditoria semanal com alerta | não | sim | sim | sim |
| Relatório com a marca do cliente | não | não | não | sim (a flag existe; o relatório ainda não) |

- **Estrutura pedida pelo Bedo em 02/12/2026**, no lugar da de 01/12 (Pro R$ 147, Agência R$ 397):
  plano de entrada Starter para destravar as primeiras vendas, preços menores e ciclo anual à vista.
- **Grátis sem "entregar o ouro"**: a correção pronta e os prompts só aparecem em UMA melhoria de
  gravidade baixa, como amostra; críticos e importantes ficam trancados (`src/lib/plan-features.ts`).
  A reauditoria semanal saiu do Grátis: o cron só reaudita sites de contas com plano pago em vigor
  (`paidUserIds` em `src/lib/history/reaudit.ts`). Quem volta ao Grátis sai da fila sem perder o histórico.
- **A auditoria sem login** (`/api/audit/free`) mostra a nota, a perda estimada em R$ por mês e a lista
  de todos os problemas achados: os 3 primeiros completos, os demais só com nome e gravidade.
- **Anual**: cartão = preapproval com cobrança de 12 em 12 meses; Pix = pagamento avulso que libera
  365 dias. `subscriptions.billing_interval` guarda o ciclo (migração `20261202000000_starter_e_anual.sql`).
  O Agência não tem preço anual definido. **[SUPOSIÇÃO]** Limites do Starter além de "1 site, auditorias
  ilimitadas" (250 páginas, 120 s de crawl) foram escolhidos entre o Grátis e o Pro.
- O pedido citava "economia de 2 meses" no Starter anual; a conta real é R$ 588 − R$ 390 = R$ 198
  (33%, cerca de 4 mensalidades), e é esse número que a tela mostra.
- Os planos pagos ganham auditoria mais profunda, não só mais cota.
- O teto de páginas é atingido só se couber no tempo de crawl do plano: num site lento o
  crawl para antes. Sites acima de ~2.000 páginas vão precisar da fila de jobs.
- `/api/audit` usa `maxDuration = 300` (precisa de Fluid Compute na Vercel, padrão em
  projetos novos).
- Cota zera na virada do mês-calendário de São Paulo. "Site" = host sem `www.`.
- Visitante sem conta usa o plano Grátis contado por IP (guardamos só um hash do IP com sal).
- Auditoria que falha (site fora do ar, URL errada) devolve a cota e o "site".
- Acima da cota, `/api/audit` responde **402** com `code: quota_audits | quota_sites`.

### Como cada forma de pagamento funciona
- **Cartão = assinatura recorrente de verdade.** Usa *Assinaturas sem plano associado*
  (`POST /preapproval`, status `pending`). O cliente é mandado ao `init_point` do Mercado Pago,
  cadastra o cartão lá (não tocamos em dados de cartão) e o MP cobra todo mês sozinho.
- **Pix = pagamento avulso que libera 30 dias** **[SUPOSIÇÃO]**. A API de assinaturas do
  Mercado Pago só cobra cartão automaticamente; não achei na documentação suporte a Pix
  Automático nela. Então o Pix gera um QR Code (`POST /v1/payments`, `payment_method_id: pix`)
  e cada pagamento aprovado soma 30 dias (pagar antes de vencer soma ao fim atual). Falta o
  lembrete por e-mail antes de vencer.
- O plano vigente é o melhor entre as assinaturas com período pago ainda válido.
- Cartão: o acesso vai até a `next_payment_date` da preapproval + **3 dias de folga**
  **[SUPOSIÇÃO]** (o MP tenta de novo por até 10 dias; após 3 cobranças recusadas ele cancela).
  O acesso é liberado assim que a preapproval fica `authorized`, antes da primeira cobrança
  cair (ela acontece em até ~1 h). Se essa primeira cobrança for recusada, o cliente pode ficar
  até ~3 dias no plano pago.
- Cancelar (`POST /api/billing/cancel`) cancela a preapproval no MP; o acesso continua até o
  fim do período já pago. Não há reembolso proporcional nem troca de plano no meio do ciclo
  (para trocar: cancelar e assinar o outro).

### Webhook (`POST /api/webhooks/mercadopago`)
- Configurar no painel do MP (Suas integrações > Webhooks) com os eventos **Pagamentos** e
  **Planos e assinaturas**, e copiar a assinatura secreta para `MERCADOPAGO_WEBHOOK_SECRET`.
- Valida `x-signature` (HMAC-SHA256 de `id:{data.id};request-id:{x-request-id};ts:{ts};`) e
  recusa `ts` com mais de 10 min.
- **Nunca confia no corpo**: busca o pagamento/preapproval na API do MP e aplica o estado.
  Repetir a mesma notificação é seguro; o Pix só soma dias na primeira vez que um pagamento
  aparece aprovado (trava no banco, testada com aprovações simultâneas).
- Pix só libera se o valor pago for pelo menos o preço do plano, em BRL.
- `external_reference = hedoseo-sub:<id da assinatura>` liga o pagamento à conta.

### Contas
- A conta de cobrança é o usuário do login (Supabase Auth): `accounts.id` = id do usuário.
  Ela é criada no primeiro uso (`ensureAccount`), sem passo extra para o cliente.
- A chave de API (`hk_...`, guardamos só o SHA-256) virou opcional: o usuário logado gera ou
  troca a dele em `POST /api/account`, para usar a API sem navegador.

### Banco
- Postgres (`DATABASE_URL`), schema em `supabase/migrations/20261201000100_assinatura.sql`
  (RLS ligado sem políticas: só o servidor acessa). Funciona com Supabase
  (pooler em modo transação: `prepare: false`). Sem `DATABASE_URL` o dev usa memória;
  em produção o app recusa subir sem banco.
- A cota é consumida com um único `INSERT ... ON CONFLICT DO UPDATE ... WHERE` para que
  auditorias simultâneas não passem do teto.

## Fora desta versão (próximos passos)
1. ~~Core Web Vitals reais~~: feito na ampliação v2 (PageSpeed Insights), ver abaixo.
2. **Sites que renderizam no cliente** (SPA): o crawler lê o HTML do servidor, como o
   primeiro passo do Googlebot. Renderização com Playwright fica para depois.
3. **Fila de jobs + progresso em tempo real** (crawls de centenas de páginas, SSE para a UI).
4. ~~Persistência e contas de usuário~~: feito, ver `docs/CONTAS.md`.
5. ~~Checks extras~~: feito na ampliação v2. Falta Search Console (dados de busca reais).
6. Rate limit e cache por domínio (a cota por plano já limita o volume por conta/IP).
7. Cobrança: lembrete de vencimento do Pix, e-mails de recibo, troca de plano com proporcional,
   página de conta, nota fiscal.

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
  O plano vem da assinatura (`plan.id` em `POST /api/audit`).
- Próximos passos: alerta da reauditoria semanal com o prompt de correção do problema novo;
  prompts de conteúdo para palavras-chave onde o site não aparece (exige Search Console).

## Ampliação v2 das verificações (dez/2026)
- De 50 para ~250 verificações em 12 áreas (novas: Imagens, Redes sociais, Acessibilidade,
  Busca com IA). Referência: Semrush ~140, SE Ranking ~115, Ahrefs ~180, Screaming Frog ~300
  (desktop, ~100 delas de acessibilidade). Todas com correção pronta e prompts.
- Leitura extra no parser (Open Graph, scripts, CSS, schema achatado, acessibilidade, simhash
  para quase-duplicados), amostra de imagens/JS/CSS por HEAD (`crawl.resources`) e testes do site
  inteiro (`crawl.probes`: http→https, www, 404 falso, llms.txt, certificado e TLS).
- **PageSpeed Insights** roda em paralelo ao rastreio, só na home (celular), dentro do mesmo
  prazo. Precisa de `PAGESPEED_API_KEY` (grátis no Google Cloud); sem ela o Google responde 429
  e os ~37 checks de velocidade real não rodam (o relatório informa `checksRun` sem eles).
- `since: 2` nos checks novos + `engineVersion` no relatório: o histórico não trata um check
  recém-criado como "problema novo" (evita e-mail de alerta em massa depois do deploy).
- **Nota mais rígida** [pedido do Bedo]: cada tipo de problema tira do teto da nota geral
  (crítico 8, atenção 2, melhoria 0,5) e qualquer crítico segura em 74. Ver `scoring.ts`.
- **Recomendação honesta do Pro** (`plan-advice.ts`): só recomenda com 2+ críticos, 5+ problemas
  importantes, ou perda mínima estimada acima de R$ 147 com 3+ importantes (regra de 01/12; desde 02/12: 1+ crítico, 3+ importantes, ou perda acima de R$ 49 com 2+ importantes, recomendando o Starter). Senão diz que o
  Grátis basta.
- noindex em login/conta/carrinho/painel não é mais acusado (é o certo nessas páginas).
- Next.js 15 manda metadados no corpo para robôs desconhecidos (streaming); o check de canonical
  fora do <head> ignora esses sites, porque Googlebot e Bingbot recebem no <head>.

## GEO: otimização para IAs (02/12/2026)
- O relatório ganhou o bloco **GEO** (`src/lib/geo.ts`, campo `geo` do `AuditReport`), montado com o
  que o crawl já coleta: `/llms.txt` (existe e está no formato), Schema JSON-LD (sem erro de sintaxe
  e com Organization/LocalBusiness/WebSite na home) e robots.txt liberando `GPTBot`, `ClaudeBot` e
  `Google-Extended`. Cada item sai como pronto, parcial, corrigir ou sem dados.
- O bloco aparece em todos os planos e também na prévia grátis da home. As correções continuam nos
  problemas da área "Busca com IA", que seguem a regra de paywall do plano.
- **Não medimos se as IAs citam o site** (não consultamos ChatGPT, Gemini nem Perplexity). Por isso a
  página de preços não promete "visibilidade nas IAs" como recurso do Pro.
- O próprio Hedoseo passou a ter `/llms.txt` (`public/llms.txt`, atualizar ao criar guias ou mudar
  preços) e a liberar os robôs de IA de forma explícita no `robots.txt`.

## Painel /admin/metrics (02/12/2026)
- **Acesso**: só e-mails da variável `ADMIN_EMAILS` (separados por vírgula). Sem login vai para
  `/entrar`; logado sem estar na lista recebe 404. Lista vazia = ninguém entra.
- **Funil (30 dias)**: URLs auditadas → cliques em "desbloquear correções" → cliques no checkout →
  novas contas pagantes. Os três primeiros vêm da tabela `hedoseo_funnel_events`
  (migração `20261202000100_funil.sql`); o último, do primeiro pagamento aprovado de cada conta.
  A tabela não guarda IP, e-mail nem conta.
- **Registrar evento nunca derruba o fluxo** (`src/lib/metrics/track.ts`): sem banco, sem tabela ou
  com banco lento (mais de 1,5 s), o evento se perde e a auditoria ou o checkout seguem.
- **MRR**: assinaturas ativas com período pago, uma por conta, anual dividido por 12.
  **Caixa líquido**: pagamentos aprovados no mês (fuso de São Paulo) menos taxa estimada do Mercado
  Pago (`MP_FEE_PIX_PERCENT` 0,99 e `MP_FEE_CARD_PERCENT` 4,98 por padrão **[SUPOSIÇÃO]**: conferir
  com a taxa real da conta). Não desconta servidor nem impostos; a API do PageSpeed é gratuita.
- **Churn**: aproximação (contas vencidas em 30 dias sem outro plano em vigor, sobre vencidas mais
  pagantes de hoje).
- **CAC e LTV ficaram de fora** de propósito: não há gasto de aquisição registrado e o LTV precisa
  de meses de histórico de cancelamento para não ser um número inventado.

## Contatos da auditoria grátis

- O e-mail deixado depois da auditoria grátis vai para a tabela `hedoseo_leads` (migração `20261202000300_leads.sql`) e aparece em `/admin/metrics`.
- A auditoria grátis não é gravada. Junto com a prévia, o servidor devolve um resumo assinado com HMAC (`LEAD_TOKEN_SECRET` ou `IP_HASH_SALT`), válido por 24 h. O formulário manda o resumo de volta, e o e-mail do relatório só usa resumo com assinatura válida: ninguém consegue usar o formulário para mandar texto próprio a terceiros.
- No máximo um e-mail de relatório por endereço por dia. Sem `RESEND_API_KEY`, o contato é gravado e nenhum e-mail sai.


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
- User-agent `HedosSEO-Bot/0.1` **[SUPOSIÇÃO]**: a URL `hedosseo.app/bot` no UA é provisória.

## Segurança
- **Proteção SSRF**: como o servidor busca URLs digitadas pelo usuário, cada host (inclusive
  em cada redirecionamento) é resolvido por DNS e recusado se apontar para rede interna
  (localhost, 10/8, 172.16/12, 192.168/16, 169.254/16 de metadata de nuvem, IPv6 privado).
  Limitação conhecida: não cobre DNS rebinding entre o lookup e a conexão.
- Corpo de resposta limitado a 5 MB; no máximo 10 redirecionamentos.
- **Falta**: rate limit por IP no `/api/audit` (necessário antes de abrir ao público).

## Pontuação **[SUPOSIÇÃO]**
- Cada categoria começa em 100. Cada problema desconta crítico 30 / aviso 12 / nota 3,
  metade fixa e metade proporcional à fração de páginas afetadas.
- Nota geral = média ponderada (crawlability e indexability peso 3, structured-data peso 1,
  demais peso 2). Os pesos são um ponto de partida para calibrar com sites reais.

## Limites de conteúdo **[SUPOSIÇÃO]**
- Title 15–60 caracteres, meta description 70–160, conteúdo raso < 200 palavras,
  TTFB lento > 800 ms, HTML pesado > 300 KB.

## Planos e assinatura (Mercado Pago)

### Planos **[SUPOSIÇÃO]** (preços e limites em `src/lib/billing/plans.ts`)
| | Grátis | Pro | Agência |
|---|---|---|---|
| Preço | R$ 0 | R$ 147/mês | R$ 397/mês |
| Auditorias por mês | 5 | 200 | 1.000 |
| Páginas por auditoria (teto) | 25 | 1.000 | 2.500 |
| Sites diferentes por mês | 1 | 10 | 50 |
| Tempo de crawl / requisições simultâneas | 45 s / 4 | 240 s / 8 | 270 s / 12 |
| Profundidade de links / links verificados | 4 / 60 | 8 / 500 | 12 / 1.500 |
| Relatório com a marca do cliente | não | não | sim (a flag existe; o relatório ainda não) |

- O Bedo pediu (01/12) preços mais altos com benefícios à altura; os números acima são a
  proposta, ainda a confirmar. Os planos pagos ganham auditoria mais profunda, não só mais cota.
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

### Contas **[SUPOSIÇÃO] provisório**
- Não havia login. Para destravar a cobrança, `POST /api/account { email }` cria uma conta e
  devolve uma **chave de API** (`hk_...`, guardamos só o SHA-256), enviada em
  `Authorization: Bearer`. Não há confirmação de e-mail nem recuperação de chave ainda.
  Trocar por login de verdade (ex.: Supabase Auth) antes de abrir ao público; o resto da
  cobrança só depende de `accountId`.

### Banco
- Postgres (`DATABASE_URL`), schema em `db/migrations/001_billing.sql`. Funciona com Supabase
  (pooler em modo transação: `prepare: false`). Sem `DATABASE_URL` o dev usa memória;
  em produção o app recusa subir sem banco.
- A cota é consumida com um único `INSERT ... ON CONFLICT DO UPDATE ... WHERE` para que
  auditorias simultâneas não passem do teto.

## Fora desta versão (próximos passos)
1. **Core Web Vitals reais** (LCP, CLS, INP) via PageSpeed Insights API ou Lighthouse;
   hoje só medimos TTFB, tamanho e compressão, que não exigem navegador.
2. **Sites que renderizam no cliente** (SPA): o crawler lê o HTML do servidor, como o
   primeiro passo do Googlebot. Renderização com Playwright fica para depois.
3. **Fila de jobs + progresso em tempo real** (crawls de centenas de páginas, SSE para a UI).
4. **Persistência** (histórico de auditorias, comparação entre datas) e login de verdade.
5. Checks extras: hreflang, Open Graph, páginas órfãs, conteúdo duplicado, tamanho de imagens,
   redirect http→https, Search Console.
6. Rate limit e cache por domínio (a cota por plano já limita o volume por conta/IP).
7. Cobrança: lembrete de vencimento do Pix, e-mails de recibo, troca de plano com proporcional,
   página de conta, nota fiscal.

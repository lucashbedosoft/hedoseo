# Lançamento no Reddit e TabNews: visão geral e calendário

Escrito em 03/12/2026. Meta: primeiras vendas até 27/01/2027. Produtos: Hedoseo (hedoseo.com.br, auditoria de SEO técnico) e Hedo Finance (hedofinance.com.br, portal de investimentos).

Arquivos desta pasta:
- 01 (este): estratégia, tabela por sub, calendário, métricas.
- 02: posts do Hedoseo (PT e EN).
- 03: posts do Hedo Finance (PT e EN).
- 04: respostas para perguntas e críticas, e como lidar com remoção e ban.
- 05: checklist antes de postar (o que só o dono pode fazer está marcado).

## 0. Aviso sobre as regras dos subs

O reddit.com bloqueia os meus robôs de pesquisa. As regras abaixo vêm de fotos e guias de terceiros (Thread Otter, LeadsRover, RedShip, SaaSCity, BigIdeasDB, de fev a nov/2026) e de uma busca feita em 03/12/2026. Nenhuma é oficial. Em todo sub vale: **confirmar ao vivo em `reddit.com/r/NOME/about/rules`** e mandar mensagem aos moderadores antes. Regras de karma e idade de conta que circulam (ex.: 7 dias e 10+ karma no r/SaaS; 30 dias e 50+ karma no r/Entrepreneur) são relatos sem fonte oficial.

## 1. Decisões do dono que mudam o roteiro

1. **Sem nome e sem rosto por enquanto.** Todos os posts abrem com "sou o desenvolvedor, projeto solo, feito no Brasil" e oferecem algo concreto (rodar a auditoria no site de quem comentar; mostrar de onde vem cada número). Risco: sem rosto, a primeira pergunta é "quem é você?". A resposta pronta está em 04. Se um dia quiser mostrar o rosto, a seção do fundador do Hedoseo já existe em `src/lib/founder.ts` (hoje escondida porque o nome está vazio).
2. **Hedo Finance sem recomendação de investimento.** Os posts falam só de dados, ferramentas e fontes. Nunca citam ativo como "bom", "barato", "para comprar". Nunca prometem retorno. Atenção: o parecer jurídico não foi pedido, e o plano do Hedo Finance (`docs/pesquisa/2026-12-03-hedofinance-plano.md`, seção 2B) lista itens do site que ainda soam como recomendação (termômetro "Otimista", selos "Descontado", Top 10 Bazin pago, IA como "Analista Sênior"). **Não poste o Hedo Finance enquanto o site no ar tiver isso.** **Atualização 03/12/2026:** esses itens já saíram do código (commits 1a98af3, 793de37 e seguintes na branch `claude/cool-lamport-q2f7p8` do Hedo Finance). Falta publicar; depois do deploy, confira no ar antes de postar. O post pode estar impecável e o primeiro comentário mostra o termômetro. Ver item 5 do checklist.
3. **Nunca inventar** número de usuários, depoimento ou resultado. Fatos que podem ser usados: "testei em 16 sites reais e conferi cada achado à mão"; "0 anúncios" no Hedo Finance; preços e limites reais (abaixo).

## 2. Fatos verificáveis que os posts usam

**Hedoseo** (de `src/lib/billing/plans.ts` e das pesquisas):
- Grátis: 5 auditorias por mês, até 25 páginas, 1 site por mês.
- Starter R$ 50/mês ou R$ 390/ano (auditorias sem teto, 250 páginas, 1 site, reauditoria semanal com alerta por e-mail).
- Pro R$ 127/mês ou R$ 990/ano (200 auditorias, 1.000 páginas, 10 sites).
- Agência R$ 297/mês ou R$ 1.990/ano (1.000 auditorias, 2.500 páginas, 50 sites; "relatório com a sua marca" está marcado como em breve: não venda isso).
- Pagamento pela Kiwify (Pix ou cartão). Rastreia só páginas públicas, não vê tráfego real, não promete posição, não consulta as IAs (a parte de GEO só verifica se os robôs de IA conseguem entrar).
- Teste: 16 sites reais, cada achado conferido à mão (`docs/pesquisa/2026-12-03-precisao.md`). Isso achou falsos positivos reais no próprio produto (ex.: arquivo que responde 404 a HEAD e 200 a GET). Só diga "corrigi" depois de conferir no código publicado que cada um foi corrigido.
- Auditoria grátis na home: limite de 5 por 10 minutos por IP (`src/app/api/audit/free/route.ts`).
- Diferenciais reais frente aos 19 concorrentes pesquisados: correção pronta com os dados do site (nos planos pagos), GEO no plano grátis, preço em real. A comparação de preço com o Semrush (US$ 139 contra R$ 50) só entra com fonte, data e câmbio, como diz a pesquisa. Nos posts eu não uso.

**Hedo Finance** (de `src/components/PricingPlansView.tsx` e `server/aiCostShield.ts`):
- Grátis: R$ 0, zero anúncios, IA com 3 perguntas por dia.
- PRO: R$ 29,99/mês ou R$ 199,99/ano (PIX ou cartão). Garantia de 7 dias. Em inglês, cobrança em US$ (US$ 79/ano via Stripe).
- PRO: a tela diz "sem limite" de IA, mas o código tem teto técnico de 500 perguntas por dia (`PRO_DAILY_LLM_REQUESTS`, padrão 500). Nos posts eu escrevo "PRO com limite diário alto". Se quiser dizer "ilimitado", decida e ajuste o código ou o texto.
- Dados: Yahoo Finance, B3, CVM e outras fontes públicas; atraso de 15 min nas cotações. O dono precisa confirmar a lista final de fontes por página (item 5 do checklist). UCITS: TER e AUM conferidos no justETF para 52 ISINs (último commit do repositório), com o rótulo "justETF" na ficha.
- A promessa de "tempo real" não vale. Use "atraso de 15 minutos".

## 3. Ordem da estratégia

1. **Antes de tudo (semana 1 e 2):** publicar, testar compra, criar histórico na conta do Reddit, convidar 10 a 20 conhecidos para testar e pedir depoimento real (e autorização para citar). Sem depoimento real, o post funciona do mesmo jeito; não invente.
2. **TabNews (Hedoseo primeiro):** o público brasileiro de devs aceita "Pitch" desde que ensine como foi feito. É o lugar mais seguro. Use a tag de pitch/divulgação que o TabNews oferecer e confirme as regras vigentes antes.
3. **r/SideProject:** autopromoção é bem-vinda. Peça: descrição, stack, aprendizados, prints.
4. **Showoff Saturday do r/webdev:** só aos sábados, post curto e técnico.
5. **Thread semanal do r/SaaS e do r/startups:** só dentro do thread, um comentário curto, sem link no título.
6. **r/brasil e r/investimentos (Hedo Finance):** só com aprovação escrita dos moderadores. Guarde a resposta deles (print).
7. **NUNCA** postar a ferramenta no r/SEO ou r/bigseo sem permissão. r/SEO remove links automaticamente e proíbe apps e "roast" de sites. Mande mensagem aos mods do r/bigseo (modelo em 04). Sem resposta, só participar respondendo dúvidas, sem link.
8. **Subs em inglês:** só para a versão EN e só depois de conferir as páginas `/en/` (hoje têm lacunas: og:image faltando, `/en/plans` do Hedo Finance dá 404 segundo o plano). No Hedo Finance, r/investing, r/Bogleheads e r/dividends: nunca postar link (ban permanente é o risco relatado).
9. **Um sub por vez, mesmo post nunca no mesmo dia, mínimo 2 semanas entre dois posts no mesmo sub.** Postar de manhã (Brasil: 9h às 12h; em inglês, 8h a 11h no horário de Nova York) e ficar 3 horas respondendo.

## 4. Tabela por sub

Todos: "confirmar ao vivo em /about/rules". Flair: use o que existir para projeto/showcase; se não houver, pergunte aos mods.

| Sub | Pode postar? | Regra relatada (terceiros, 2026) | Flair | Dia | O que exigem |
|---|---|---|---|---|---|
| TabNews (não é Reddit) | Sim | Pitch permitido se explicar como foi feito | tag de pitch/divulgação | Ter a qui, manhã | Conteúdo técnico, não só anúncio |
| r/SideProject | Sim | Autopromoção explicitamente bem-vinda; não repetir post em menos de 2 semanas | Show/Project, se houver | Ter a qui, manhã | Descrição, stack, aprendizados, prints |
| r/webdev | Só aos sábados | Projetos só no Showoff Saturday; fora, removido | o do thread | Sábado | Post curto, técnico, sem tom de anúncio |
| r/SaaS | Restrito | Flair obrigatório, regra 90/10, conta com 7+ dias e 10+ karma (relato fev/2026); jul/2026: só com permissão ou em thread designado | "Show r/SaaS", se houver | Thread semanal | Números reais, história honesta |
| r/startups | Só no thread semanal | Links comerciais fora do thread são removidos | do thread | Dia do thread (conferir) | Experiência, métricas |
| r/SEO | Não | Links removidos automaticamente; sem apps, sem autopromoção, sem roast | n/a | n/a | Só responder dúvidas, sem link |
| r/bigseo | Só com permissão dos mods | "Allowed only with moderator permission or in designated threads" (ago/2026) | n/a | n/a | Mensagem aos mods antes |
| r/TechSEO, r/juststart | Não verificado | Tratar como r/bigseo | n/a | n/a | Mensagem aos mods |
| r/Entrepreneur, r/marketing | Restrito/proibido | Relato LeadsRover, ago/2026 | n/a | n/a | Não postar |
| r/brdev | Arriscado | Relatos de remoção por autopromoção mesmo com post bem recebido | conferir | n/a | Mensagem aos mods; só conteúdo técnico |
| r/brasil | Só com aprovação (Hedo Finance) | Regra não verificada | conferir | fim de semana | Título neutro, aprovação dos mods guardada |
| r/investimentos, r/farialimabets | Só com aprovação | Regra não verificada | conferir | conferir | Aprovação dos mods por escrito; sem aprovação, só responder sem link |
| r/eupersonalfinance (EN) | Só depois do UCITS impecável | Regra não verificada | conferir | conferir | Mensagem aos mods |
| r/investing, r/Bogleheads, r/dividends | Nunca com link | Autopromoção dá ban permanente (relato) | n/a | n/a | Não postar |

## 5. Calendário de 04/12/2026 a 27/01/2027

Evitar 24 a 26/12 e 31/12 a 01/01 (pouca atenção). Cada post sai com a oferta de responder todo mundo; reserve 3 horas livres depois de postar. Datas dependem do checklist (05) estar concluído: se atrasar, empurre tudo, não pule item.

| Semana | Datas | Hedoseo | Hedo Finance | Dono (não é post) |
|---|---|---|---|---|
| 1 | 04 a 10/12 | Deploy, teste de compra, Search Console, e-mails | Idem; conferir o que ainda soa como recomendação | Começar a comentar de forma útil no Reddit (3 a 5 comentários por dia, sem link). Enviar convites aos 10 a 20 testadores (05). |
| 2 | 11 a 17/12 | Testadores usam; corrigir bugs; coletar depoimentos | Testadores usam; corrigir dados | Mensagem aos mods (r/bigseo, r/brasil, r/investimentos). Ter 2 semanas de histórico de comentários. |
| 3 | 14 a 20/12 | **Ter 15/12: TabNews, post (a) bastidor.** **Qui 17/12: r/SideProject, post (a) com título e abertura diferentes.** **Sáb 19/12: Showoff Saturday r/webdev, versão curta e técnica.** | Só se os pré-requisitos estiverem no verde (ver 1.2); senão, nada | Responder tudo em até 1 h nas primeiras 3 h, depois 2 vezes por dia. |
| 4 | 21 a 27/12 | **Não postar de 24 a 26/12.** Só responder e registrar bugs (04). | Idem | Descanso. Registrar as métricas (seção 6). |
| 5 | 28/12 a 03/01 | Qua 30/12: escolher a oferta "audite e eu respondo" com base no que funcionou. **Não postar em 31/12 e 01/01.** | Idem | Preparar posts (b). |
| 6 | 04 a 10/01 | **Ter 05/01: TabNews, post (b) "me mande o site".** **Qua 06/01: comentário no thread semanal do r/SaaS** (comentário curto, sem repetir o post). | **Sáb 09/01: preparação**, nada postado. | |
| 7 | 11 a 17/01 | Sáb 16/01: Showoff Saturday r/webdev, post (b) curto (≥ 2 semanas após 19/12) | **Ter 12/01: TabNews, post (a) bastidor.** | Se os mods do r/brasil aprovaram, **sáb 16/01: r/brasil**. |
| 8 | 18 a 24/01 | Qui 21/01: thread do r/startups, comentário curto | **Qui 21/01: r/SideProject post (a)**, mas só se não houver post do Hedoseo no mesmo sub nas 2 semanas anteriores (o último foi 17/12: ok). **Ter 19/01: r/investimentos post (b)**, só com aprovação. | |
| 9 | 25 a 27/01 | Reler comentários, converter interessados em conversa (oferta de plano sob demanda) | Idem | **Qua 27/01: fechar o balanço** (seção 6) e decidir o próximo mês. |

Observações:
- Dois produtos do mesmo autor nos mesmos subs em datas próximas parecem campanha. Por isso Hedoseo e Hedo Finance ficam em semanas diferentes no mesmo sub.
- Versões EN: opcionais, só depois de 28/01 se as páginas EN estiverem corretas. Os textos estão em 02 e 03.
- O foco de vendas até 27/01 é o Hedoseo (menos risco legal). O Hedo Finance é apostar, não prometer.

## 6. Métricas: o que acompanhar e onde olhar

Metas realistas não existem para este tipo de lançamento. Use as métricas para decidir, não para se cobrar.

**Hedoseo**
- **Funil do site:** `https://hedoseo.com.br/admin/metrics` (precisa estar logado com e-mail em `ADMIN_EMAILS`). Mostra o funil dos últimos dias com os eventos `audit_free`, `lead`, `unlock_click`, `checkout_click`, `audit` (código: `src/lib/metrics/track.ts`; cliques medidos por `trackClick` em `src/lib/track-client.ts`), receita recorrente, caixa do mês e cancelamentos. Se aparecer "A tabela do funil ainda não existe", rode no Supabase a migração `supabase/migrations/20261202000100_funil.sql`.
- **Visitas e origem:** o Hedoseo hoje não tem analytics de visitas no código. Use as estatísticas do próprio TabNews (visualizações do post), o Reddit (visualizações e votos do post) e o Vercel Analytics, se o dono ativar (sugestão: ligar em Vercel, Analytics; não exige código no Next se usar o painel e o pacote, mas isso é mudança de código, que eu posso fazer).
- **Vendas:** painel da Kiwify (vendas, reembolsos). Conferir se bate com `/admin/metrics`.

**Hedo Finance**
- **Funil:** `/admin/metrics` do Hedo Finance (API `/api/admin/metrics`, definida em `api/index.ts`; usa `ADMIN_SECRET`/e-mails do painel; o dono confirma o acesso). Eventos do cliente: `page_view_asset`, `run_comparison`, `import_b3_sheet`, `hit_paywall`, `click_checkout` (`src/lib/funnelEvents.ts`). PostHog opcional (`NEXT_PUBLIC_POSTHOG_KEY`). Vendas: Stripe e Mercado Pago/PIX.

**Tabela semanal (copie para uma planilha)**

| Semana | Posts feitos | Visualizações dos posts | Visitas | Auditorias grátis | Cadastros (lead) | Cliques em checkout | Vendas | Reembolsos | Bugs achados |
|---|---|---|---|---|---|---|---|---|---|

Leitura rápida: muita visita e pouca auditoria = home confusa; muita auditoria e pouco cadastro = resultado não convence; muito `checkout_click` e nenhuma venda = problema no pagamento (teste de novo a compra, 05 item 4).

## 7. Se o post for removido ou levar downvote

- **Removido por filtro automático (aparece só para você):** abra o post deslogado ou em janela anônima. Se não aparece, foi removido. Não repostar. Mande mensagem educada aos mods perguntando qual regra foi quebrada e se pode repostar de outro jeito (modelo em 04).
- **Removido com motivo:** leia o motivo, agradeça, ajuste, e só repita depois de 2 semanas e com o ok dos mods.
- **Downvote nos primeiros 30 minutos:** não apague, não repostar, não pedir votos a amigos (isso é manipulação e dá ban). Responda o primeiro comentário crítico com um fato. Se o post ficar em 0 ou negativo depois de 3 horas, deixe quieto e use o que aprendeu.
- **Comentário hostil:** seguir as respostas de 04. Concordar com o que for verdade, corrigir, agradecer.
- **Ban:** seção final de 04. Não crie conta nova para repostar: é motivo de ban em todos os subs.
- **Aprender:** anote na planilha o que foi dito mais de uma vez. Se três pessoas dizem a mesma coisa, é bug ou texto ruim, não hate.

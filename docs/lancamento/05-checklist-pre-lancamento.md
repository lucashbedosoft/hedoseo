# Checklist pré-lançamento (em ordem)

Legenda: **[DONO]** só você pode fazer (login, pagamento, contas). **[CLAUDE]** eu posso fazer no código ou em ferramentas quando você pedir. **[AMBOS]** eu preparo e você confirma.

Nenhuma etapa de postar começa antes de B, C e D estarem completos nos dois sites. Datas-alvo em `01-visao-geral-e-calendario.md`.

## A. Publicar o que já está pronto

- [ ] **[DONO]** Hedoseo: abrir o PR da branch `claude/cool-lamport-q2f7p8` para `main` e fazer o merge. Conferir que a Vercel gerou o deploy de produção sem erro (aba Deployments).
- [ ] **[DONO]** Hedo Finance (repositório `hedo-finance-1-`): a branch `claude/cool-lamport-q2f7p8` também existe lá, mas o diretório local tem 2 arquivos modificados e não salvos (`src/data/marketUniverse.ts` e `src/i18n/uiCopy.ts`). Decida se entram no commit antes do merge. Eu não commito: você ou me peça.
- [ ] **[DONO]** Abrir os dois sites em janela anônima e conferir: home, /precos (ou /planos), uma auditoria grátis no Hedoseo, uma ficha no Hedo Finance (ex.: uma ação da B3), versão em inglês.
- [ ] **[CLAUDE]** Rodar as verificações de código antes do merge (testes, `tsc`, lint) e listar o que falha. Peça e eu rodo.
- [ ] **[AMBOS]** Hedo Finance: antes de qualquer post, conferir se ainda existem no site (a) o termômetro "Otimista/Pessimista", (b) selos "Descontado/Abaixo do preço justo", (c) Top 10 Bazin pago, (d) IA com nome "Analista Sênior", (e) selo "Conformidade CVM 20", (f) "tempo real" no texto, (g) "MAIS ESCOLHIDO" e preço riscado. Se existir qualquer um, **não postar o Hedo Finance**. Isso está no plano `docs/pesquisa/2026-12-03-hedofinance-plano.md` (seções 2B e 5). **Atualização 03/12/2026:** esses itens já saíram do código (commits 1a98af3, 793de37 e seguintes na branch `claude/cool-lamport-q2f7p8` do Hedo Finance). Falta publicar; depois do deploy, confira no ar antes de postar. **[CLAUDE]** já fez a limpeza no código; **[DONO]** decide a opção A/B da CVM e se contrata parecer (você decidiu não ter; o risco fica com você).

## B. Variáveis de ambiente na Vercel (Settings > Environment Variables, ambiente Production)

### Hedoseo (de `.env.example` e do código)
Obrigatórias para vender:
- [ ] **[DONO]** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (Supabase > Project Settings > API).
- [ ] **[DONO]** `DATABASE_URL` (Supabase > Connect > Transaction pooler, porta 6543). Em produção é obrigatória; sem ela o funil, os pedidos e as assinaturas não gravam.
- [ ] **[DONO]** `KIWIFY_WEBHOOK_TOKEN` (token que a Kiwify mostra ao criar o webhook). **Atenção:** esta variável é usada no código (`src/app/api/webhooks/kiwify/route.ts`) mas **não está listada em `.env.example`**, que ainda cita só Mercado Pago. Sem ela o webhook responde 500 e nenhuma compra libera plano. **[CLAUDE]** posso corrigir o `.env.example`.
- [ ] **[DONO]** `NEXT_PUBLIC_APP_URL=https://hedoseo.com.br` e `APP_URL=https://hedoseo.com.br`.
- [ ] **[DONO]** `CRON_SECRET` (qualquer texto longo aleatório; a reauditoria diária usa).
- [ ] **[DONO]** `RESEND_API_KEY` e `ALERT_EMAIL_FROM` (e verificar o domínio hedoseo.com.br no Resend; sem isso, alertas e e-mails de auditoria não saem).
- [ ] **[DONO]** `IP_HASH_SALT` (texto aleatório).
- [ ] **[DONO]** `PAGESPEED_API_KEY` (grátis, Google Cloud Console > PageSpeed Insights API). Sem ela o PageSpeed dá erro 429 e a auditoria roda com menos verificações (210 em vez de 247, segundo o histórico do repositório).
- [ ] **[DONO]** `ADMIN_EMAILS` (seu e-mail, para abrir `/admin/metrics`).
Opcionais: `PIX_ENABLED`, `LEAD_TOKEN_SECRET`, `AUTH_GOOGLE_ENABLED`, `MP_FEE_*`. `MERCADOPAGO_*` só se ainda usar (o checkout hoje é Kiwify).
- [ ] **[DONO]** No Supabase, rodar todas as migrações em `supabase/migrations/` (a última é `20261202152954_permissoes_tabelas.sql`; a do funil é `20261202000100_funil.sql`) e conferir em Authentication > URL Configuration o Site URL e o Redirect `https://hedoseo.com.br/auth/callback`.

### Hedo Finance (de `.env.example`)
- [ ] **[DONO]** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] **[DONO]** `NEXT_PUBLIC_SITE_URL`, `APP_URL`, `PUBLIC_APP_URL`: o exemplo aponta para `https://hedofinance.vercel.app`. Em produção deve ser `https://www.hedofinance.com.br` (ou o domínio canônico que você usa; o comentário do webhook do Stripe cita `www`). Errado = links, sitemap e canonical errados.
- [ ] **[DONO]** IA: `OPENROUTER_API_KEY` e `GEMINI_API_KEY`.
- [ ] **[DONO]** Dados de mercado: `BRAPI_TOKEN`, `TWELVEDATA_API_KEY`, `FINNHUB_API_KEY`.
- [ ] **[DONO]** Cobrança: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY_BRL`, `STRIPE_PRICE_ANNUAL_BRL` (e USD se for vender em inglês); `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`; `ABACATEPAY_API_KEY`, `MERCHANT_PIX_KEY`, `MERCHANT_RECEIVER_NAME`, `MERCHANT_RECEIVER_CITY`. Confirme com o painel de cada um quais você realmente usa; eu não sei qual meio paga o PIX hoje em produção.
- [ ] **[DONO]** `CRON_SECRET`, `ADMIN_SECRET` (conciliação de PIX falha fechada se vazio), `RESEND_API_KEY`, `RESEND_FROM_EMAIL`.
- [ ] **[DONO]** `GOOGLE_SITE_VERIFICATION` (valor da verificação do Search Console, ver seção E), `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `VITE_SENTRY_DSN`, `NEXT_PUBLIC_POSTHOG_KEY` (opcional).
- [ ] **[DONO]** Atenção: o `.env.example` do repositório traz o valor de `NEXT_PUBLIC_PIX_KEY` preenchido com o que parece uma chave PIX real. Ela vai para o navegador (por ser `NEXT_PUBLIC_`), então não é segredo, mas confirme que é a chave que você quer mostrar publicamente e considere trocar por uma de CNPJ/aleatória.
- [ ] **[CLAUDE]** Posso conferir se as variáveis estão cadastradas (nomes, não valores) pela Vercel e apontar o que falta. Preciso do acesso à Vercel liberado.
- [ ] Depois de salvar variáveis, **[DONO]** faça um novo deploy (variáveis só valem no próximo deploy).

## C. Teste de compra real (PIX, cartão e cancelamento), nos dois sites

Use o próprio dinheiro e peça reembolso depois. Faça com um e-mail novo.

### Hedoseo (Kiwify)
- [ ] **[DONO]** Na Kiwify, Apps > Webhooks > Criar: URL `https://hedoseo.com.br/api/webhooks/kiwify`, eventos: Compra aprovada, Assinatura renovada, Reembolso, Chargeback, Assinatura cancelada. Copiar o token para `KIWIFY_WEBHOOK_TOKEN` e redeployar.
- [ ] **[DONO]** Conferir que cada produto Kiwify tem o link certo no código (`KIWIFY_CHECKOUT` em `src/lib/billing/plans.ts`) e o preço certo: Starter R$ 50/mês e R$ 390/ano; Pro R$ 127 e R$ 990; Agência R$ 297 e R$ 1.990.
- [ ] **[DONO]** Criar conta no site com e-mail novo. Ir em /precos, clicar em Starter mensal. Conferir que o checkout abre com o e-mail preenchido.
- [ ] **[DONO]** Pagar com **PIX** (menor valor possível: o próprio Starter). Conferir: (1) Kiwify mostra a venda aprovada; (2) no site, /painel mostra plano Starter; (3) no Supabase (Table editor) a assinatura/pedido apareceu com status ativo; (4) o evento `checkout_click` aparece em /admin/metrics.
- [ ] **[DONO]** Repetir com **cartão** (outro e-mail ou após cancelar). Mesmos 4 conferes.
- [ ] **[DONO]** Cancelar a assinatura pela Kiwify (painel do cliente ou do vendedor) e conferir: o site marca o cancelamento sem tirar o acesso antes do fim do ciclo (confira a regra no código/DECISIONS). Fazer um reembolso e conferir que o plano volta para grátis.
- [ ] **[DONO]** Testar pagamento com um e-mail diferente do da conta: o plano chega ao usuário certo? Se não, anote como bug para mim.
- [ ] **[DONO]** Nos logs da Vercel (Runtime logs), buscar `[kiwify]`: deve ter linhas "compra aprovada" e não `assinatura inválida` nem `sem plano reconhecido`.

### Hedo Finance (PIX, cartão via Stripe, Mercado Pago)
Webhooks do Hedo Finance (no código): `/api/stripe/webhook` (Stripe), `/api/webhooks/pix`, `/api/webhooks/payment` e `/api/billing/webhook` (Mercado Pago/pagamento). **Não há Kiwify no Hedo Finance.**
- [ ] **[DONO]** No painel do Stripe: cadastrar o webhook `https://www.hedofinance.com.br/api/stripe/webhook` com os eventos `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.paid`, `invoice.payment_succeeded`; copiar o segredo para `STRIPE_WEBHOOK_SECRET`.
- [ ] **[DONO]** No painel do Mercado Pago (Suas integrações > Webhooks): cadastrar a URL de notificações do pagamento e copiar a assinatura secreta para `MERCADOPAGO_WEBHOOK_SECRET`.
- [ ] **[DONO]** Compra de teste com **PIX** (plano mensal R$ 29,99): conferir que o PRO ativa na conta, a tabela de assinaturas no Supabase, o recibo por e-mail e que o PIX aparece no painel do provedor. Se não ativar sozinho, existe a conciliação manual `POST /api/admin/reconcile-pix` (exige `ADMIN_SECRET`).
- [ ] **[DONO]** Compra de teste com **cartão** (Stripe): mesmo roteiro. Em modo teste primeiro (cartão `4242 4242 4242 4242`), depois uma compra real.
- [ ] **[DONO]** Cancelar pelo portal (`/api/billing/portal`) e conferir: acesso até o fim do período, e-mail de confirmação. Pedir reembolso dentro dos 7 dias e conferir que o PRO volta a grátis.
- [ ] **[DONO]** Conferir que o plano grátis mostra "3 perguntas por dia" na IA e que na 4ª aparece uma mensagem clara (não um checkout aberto sozinho).
- [ ] **[CLAUDE]** Posso ler os logs da Vercel e as tabelas do Supabase (leitura) depois do teste para confirmar o resultado, se você liberar o acesso.

## D. E-mails de contato (conferir que existem e recebem)

Do código:
- **Hedoseo:** `suporte@hedoseo.com.br` (aparece 5 vezes no site, inclusive /sobre) e `alertas@hedoseo.com.br` (remetente dos alertas; só precisa existir para envio via Resend, mas crie também uma resposta). **Não existe `contato@hedoseo.com.br` no código** (o `contato@seusite.com.br` é só um exemplo gerado para o cliente). Se quiser usar contato@ nos posts, crie-o ou use suporte@.
- **Hedo Finance:** `contato@hedofinance.com.br` (17 usos), `dpo@hedofinance.com.br` (privacidade/LGPD, 10 usos), `alertas@` (remetente), `financeiro@`, `fundador@` (aparecem uma vez cada; conferir se vão a lugar nenhum).
- [ ] **[DONO]** Criar/conferir caixas: suporte@hedoseo, contato@ e dpo@hedofinance (obrigatórias). Mandar um e-mail de teste de fora para cada uma e responder.
- [ ] **[DONO]** SPF, DKIM e DMARC dos dois domínios (Resend mostra os registros DNS). Sem isso os e-mails caem em spam.
- [ ] **[CLAUDE]** Posso conferir onde `financeiro@` e `fundador@` aparecem no código do Hedo Finance e se devem ser trocados.

## E. Google Search Console, Bing e IndexNow

- [ ] **[DONO]** Search Console: adicionar a propriedade de domínio `hedoseo.com.br` (verificação por DNS TXT) e outra para `hedofinance.com.br`. No Hedo Finance, pode usar `GOOGLE_SITE_VERIFICATION` (meta tag).
- [ ] **[DONO]** Enviar o sitemap: Hedoseo `https://hedoseo.com.br/sitemap.xml`; Hedo Finance conforme o sitemap publicado (o plano diz que tem cerca de 26 mil URLs, com fichas rasas e tickers "fantasma": o plano recomenda reduzir para 2 a 3 mil antes de enviar). Se ainda não foi reduzido, **não envie o sitemap grande**.
- [ ] **[DONO]** Em "Inspeção de URL", pedir indexação das páginas principais (Hedoseo: home, /precos, /sobre, /auditoria, 2 a 3 guias; Hedo Finance: home, /planos, 2 a 3 fichas, 1 ranking). Limite diário de pedidos é baixo: 10 a 15 por dia.
- [ ] **[DONO]** Bing Webmaster Tools: adicionar os dois sites (pode importar do Search Console) e enviar o sitemap.
- [ ] **[DONO]** Rodar o IndexNow do Hedoseo (já tem a chave pública em `public/f1e903011d5d99625f17ddbe57e80d66.txt`): depois do deploy, no terminal do repositório, `npm run indexnow` (ou `npx tsx scripts/indexnow.ts`, confira o nome em `package.json`). Deve imprimir `IndexNow: 200` ou `202` e o número de URLs. O Google não usa IndexNow; é para Bing e outros. Hedo Finance: o `public/` tem a chave `5cb41b61444745e0463ae6f095f0647b.txt`; confira se existe um script equivalente. **[CLAUDE]** posso criar um, se não houver.
- [ ] **[DONO]** Conferir `https://hedoseo.com.br/robots.txt` e `https://hedofinance.com.br/robots.txt` (o plano diz que `/en/contact` está bloqueado por engano no Hedo Finance).
- [ ] Lembrar: SEO leva semanas. Não conte com tráfego do Google até 27/01; conte com Reddit, TabNews e conhecidos.

## F. Conta de Reddit com histórico

- [ ] **[DONO]** Usar uma conta pessoal e verdadeira, com o seu nome de usuário real (qualquer um, sem precisar de nome/foto). Não crie conta nova só para o lançamento.
- [ ] **[DONO]** Idade e karma: não há mínimo oficial que eu tenha conseguido confirmar. Relatos de terceiros citam: r/SaaS ~7 dias e 10+ karma; r/Entrepreneur ~30 dias e 50+ karma. **Confirmar ao vivo em `/about/rules` de cada sub.** Regra prática: conta com pelo menos 30 dias e 100+ karma de comentários antes do primeiro post.
- [ ] **[DONO]** Durante 1 a 2 semanas (de 04/12 a 17/12), comentar de forma útil, sem link e sem citar seus produtos: responder dúvidas em r/webdev, r/SideProject, r/brdev (regra: ler a regra do sub antes), r/SEO (só texto), r/investimentos (só dados e fontes, sem recomendação). 3 a 5 comentários por dia.
- [ ] **[DONO]** Preencher o perfil com texto honesto ("desenvolvedor, projeto Hedoseo e Hedo Finance"), sem rosto.
- [ ] **[DONO]** Enviar as mensagens aos moderadores (modelos em 04, seção E): r/bigseo, r/brasil, r/investimentos, r/farialimabets, r/SaaS. Guardar print das respostas.
- [ ] **[DONO]** Criar conta no TabNews (se não tiver), ler as regras de publicação de divulgação (confirmar ao vivo).

## G. Convidar 10 a 20 conhecidos para testar

- [ ] **[DONO]** Lista de 10 a 20 pessoas (dono de site, dev, amigo que investe). Não peça "elogio", peça "me diga o que está errado".
- [ ] **[DONO]** Mensagem de convite (adapte):

> Oi, [nome]. Fiz um projeto sozinho e queria sua ajuda por 10 minutos. [Hedoseo: é uma ferramenta que analisa o seu site e diz o que impede o Google de entender; / Hedo Finance: é um site de dados de ações, FIIs e ETFs, sem anúncios.] Tem plano pago, mas você não precisa pagar nada para testar [e eu dou o PRO/Starter por [prazo] se quiser ir mais fundo]. Pode abrir [link], [rodar no seu site / olhar um ativo que você conhece] e me responder 5 perguntinhas? Pode ser sincero: quero saber o que está errado, confuso ou feio. Se algum dia eu citar o que você disser, só com a sua autorização. Obrigado!

- [ ] **[DONO]** Formulário de feedback (Google Forms), 5 perguntas:
  1. Em uma frase, o que você acha que esta ferramenta faz?
  2. O que você tentou fazer? Conseguiu? Se não, onde travou?
  3. Algum número, nota ou texto pareceu errado ou injusto? Qual?
  4. Algo pareceu confuso, pouco confiável ou "mais um" de outras coisas que você já viu?
  5. Pagaria R$ [preço do plano de entrada] por mês? Por quê sim ou por quê não? (opcional: posso citar seu comentário no site? Nome ou anônimo)
- [ ] **[DONO]** Depoimentos: só publicar com autorização escrita da pessoa e com o texto exato que ela disse. Nunca inventar nem editar o sentido. **[CLAUDE]** adiciono o depoimento ao site quando você me mandar o texto e a autorização.
- [ ] **[DONO]** Para o Hedo Finance: pedir a 2 ou 3 conhecidos que conferem 10 fichas contra o Investidor10 e relatem divergências (o plano exige alguém de fora conferindo, não você).

## H. Monitoramento (Sentry, Vercel, painéis)

- [ ] **[DONO]** Criar conta e projeto no Sentry para cada site e colocar os DSN nas variáveis (`SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `VITE_SENTRY_DSN` no Hedo Finance, que já tem o código de instrumentação em `src/instrument.ts`). O Hedoseo não tem Sentry instalado no `package.json`; **[CLAUDE]** posso instalar e configurar se pedir.
- [ ] **[CLAUDE]** Com o MCP do Sentry disponível, depois de existir o projeto: criar alertas (erro novo, pico de erros, falha em `/api/webhooks/kiwify`, `/api/audit`, `/api/stripe/webhook`) e um monitor de uptime para a home e para a página de preços dos dois sites. Preciso que você me diga o nome da organização e dos projetos.
- [ ] **[DONO]** Ligar alertas por e-mail da Vercel para deploy falho e erro de função.
- [ ] **[DONO]** No dia do post, deixar abertos: `/admin/metrics` (Hedoseo), Vercel > Logs, Kiwify, Sentry, o post.

## I. Plano B se o site cair no pico

O limite de requisições do Hedoseo (`src/lib/rate-limit.ts`) guarda os contadores em memória por instância na Vercel; o próprio código diz que o limite é aproximado. A auditoria grátis aceita 5 por 10 minutos por IP. Cada auditoria chega a ~45 s de CPU.
- [ ] **[DONO]** Antes do post, confira na Vercel o plano contratado (limites de funções simultâneas e duração) e o gasto máximo (Spend Management).
- [ ] **[CLAUDE]** Possíveis defesas (peça e eu implemento): fila ou limite global de auditorias simultâneas; mover o limite para Redis (Upstash); cache do resultado da mesma URL por 10 a 30 min; mensagem amigável "estamos com muita procura, tente em 2 minutos" em vez de erro; página estática de contingência; limite de páginas menor no plano grátis durante o pico (ex.: 10).
- [ ] **[DONO]** Se cair: (1) responda no post: "O post bombou e o servidor está lento, estou ajustando. Obrigado pela paciência." (2) Não apague o post. (3) Ative a modalidade de manutenção que eu preparar. (4) Depois do pico, comente com "voltou".
- [ ] **[AMBOS]** Hedo Finance: o limite compartilhado entre instâncias e a segurança do `/api/health` e `/api/billing/status` estão na Etapa 4 do plano; conferir que foram feitos.

## J. O que ainda não foi feito pelo código (depende de você ou de pedido)

- [ ] **Página de transparência com números reais** (usuários, assinantes, erros corrigidos) do Hedo Finance: **depende de dados do dono** (item 6 do plano). Sem números reais, a página de "erros corrigidos" e a metodologia podem existir sem contagem de usuários. **[CLAUDE]** crio a página de "erros corrigidos" e "metodologia" quando você pedir; os números só você fornece.
- [ ] Seção do fundador do Hedoseo: escondida porque o nome está vazio em `src/lib/founder.ts`. Decisão do dono: manter oculta. Só mude se quiser.
- [ ] Hedo Finance: dados da empresa para o rodapé e a privacidade (razão social, CNPJ, endereço). **[DONO]**.
- [ ] Hedo Finance: lista final de fontes por tela (item 5) e a cópia dos textos de IA (sem "Analista"). **[AMBOS]**.
- [ ] Hedoseo: confirmar que o resultado grátis não pede e-mail antes de mostrar valor (ou ajustar o texto dos posts). **[AMBOS]**.
- [ ] Versão em inglês dos dois sites revisada antes dos posts EN. **[CLAUDE]** audita; **[DONO]** aprova.
- [ ] Analytics de visitas no Hedoseo (hoje só há o funil de eventos). **[CLAUDE]** posso adicionar Vercel Web Analytics ou outro, se pedir.
- [ ] Parecer jurídico do Hedo Finance: decisão do dono é não ter; o roteiro mantém linguagem sem recomendação. Risco assumido pelo dono.

## K. Dia do post (resumo)

- [ ] Reler o post uma vez e conferir cada número contra o site.
- [ ] Postar entre 9h e 12h (horário de Brasília) em dia útil, exceto sábado para o r/webdev.
- [ ] Ficar online por 3 horas e responder todos os comentários.
- [ ] Anotar bugs na planilha (04, seção C).
- [ ] No dia seguinte, registrar métricas (01, seção 6).

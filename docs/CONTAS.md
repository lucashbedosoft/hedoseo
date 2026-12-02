# Contas, histórico e reauditoria semanal

Primeira versão. Itens **[SUPOSIÇÃO]** foram decididos sem confirmação.

## O que faz
- **Login** com e-mail e senha pelo Supabase Auth (`/entrar`). Confirmação de e-mail volta em `/auth/callback`.
- **Histórico**: quando o usuário está logado, cada `POST /api/audit` salva o relatório completo
  no site dele (`sites` + `audits`). Anônimo continua funcionando como antes, sem salvar.
  A resposta ganha o campo `saved: { siteId, auditId }` (ou `null` se falhou ao salvar).
- **Painel** (`/painel`): lista os sites com a última nota e a variação. Na página do site
  (`/painel/sites/[id]`): gráfico da nota, o que é novo / piorou / foi resolvido desde a
  auditoria anterior, problemas atuais e tabela do histórico (até 52 auditorias).
- **Reauditoria semanal**: Vercel Cron chama `/api/cron/reaudit` todo dia às 09:00 UTC (06:00 em
  Brasília). Cada execução reaudita os sites com reauditoria ligada cuja última auditoria tem
  7 dias ou mais, então cada site é reauditado uma vez por semana.
  Só entram sites de contas com plano pago em vigor (Starter, Pro ou Agência).
- **Alerta por e-mail** (Resend) quando, comparando com a auditoria anterior, a nota cai
  **5 pontos ou mais** ou aparece um problema **crítico novo** **[SUPOSIÇÃO]**.
  Cada site tem chaves para desligar a reauditoria e o alerta.

## Configurar
1. Crie um projeto no Supabase e rode `supabase/migrations/20261201000000_contas_e_historico.sql`
   (SQL Editor, ou `supabase db push`).
2. Em Authentication > URL Configuration, coloque a URL do app em Site URL e
   `https://SEU-APP/auth/callback` em Redirect URLs.
3. Crie uma conta no Resend, verifique o domínio do remetente e gere a chave.
4. Copie `.env.example` para `.env.local` (e para as variáveis do projeto na Vercel) e preencha.
   `CRON_SECRET` pode ser qualquer texto longo aleatório.

## Banco
- `sites`: um por usuário + origem (`https://exemplo.com.br/`). Auditar `exemplo.com.br/blog`
  cai no mesmo site **[SUPOSIÇÃO]**.
- `audits`: nota, contagem por severidade e o `AuditReport` inteiro em `jsonb`.
- **RLS** em tudo: cada usuário só lê e altera o que é dele (testado em Postgres com
  `auth.uid()` simulado). A reauditoria usa a service role key, só no servidor.

## Limites conhecidos
- Cada auditoria leva até ~45 s. Uma execução do cron (300 s, 4 em paralelo) processa uns
  **20 sites por dia**, ou seja ~140 sites por semana. Acima disso, precisa de fila
  (ex.: Supabase Queues, Inngest ou QStash).
- `maxDuration = 300` exige fluid compute na Vercel (padrão em projetos novos).
- Site fora do ar na reauditoria: não salva auditoria vazia, só empurra a próxima tentativa
  para a semana seguinte e não alerta **[SUPOSIÇÃO]**. Pode valer avisar "site fora do ar".
- O relatório inteiro fica em `jsonb`. Com muitos usuários, mover relatórios antigos para
  storage ou guardar só o diff.
- Sem limite por plano ainda: qualquer conta pode adicionar quantos sites quiser.
  Isso entra junto com a assinatura.
- Ainda sem rate limit no `/api/audit`.

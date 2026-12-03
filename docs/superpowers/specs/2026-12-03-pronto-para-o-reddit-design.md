# Hedoseo pronto para o Reddit — design

Data: 03/12/2026. Pesquisas que embasam este plano: `docs/pesquisa/`.

## Por quê

O dono quer divulgar o Hedoseo no Reddit (comunidades brasileiras e em inglês) sem levar hate, e que
as pessoas cheguem, gostem, assinem e o site suba no Google. Para isso o site e a ferramenta precisam
estar "1000% certos". No Reddit, gente de SEO roda a ferramenta em sites que conhece e no próprio
hedoseo.com.br; um falso positivo, uma nota absurda ou um número inventado vira o comentário mais votado.

## Metas

1. **A ferramenta acerta.** Nenhum falso positivo comprovado entre críticos e avisos nos 16 sites de
   referência (`docs/pesquisa/2026-12-03-precisao.md`). Notas que um especialista assinaria: sites
   tecnicamente bons (MDN, Vercel, Ahrefs, Backlinko) em 80+; site fraco abaixo de 70; a ordem entre
   sites faz sentido; a mesma URL rodada duas vezes varia no máximo 2 pontos.
2. **Nada inventado.** A perda em R$ só aparece com os números do próprio usuário (visitas, conversão,
   ticket). Sem eles, cada problema mostra impacto alto/médio/baixo. Checks que o Google desmentiu
   publicamente saem ou viram dica sem peso na nota.
3. **O próprio site é exemplar.** hedoseo.com.br tira 95+ na própria auditoria, 100 de SEO no
   Lighthouse em todas as páginas, zero erro no validador nas páginas principais.
4. **Converte.** Campo de URL no topo da home, resultado que mostra valor antes de pedir cadastro,
   caminho sem quebras até a assinatura, prova e garantia visíveis.
5. **Visual no nível dos grandes**, mantendo a identidade (direção "noite e papel").

## Não metas

- Reescrever a stack ou trocar de framework.
- Inventar prova social, números ou depoimentos. Comparações com concorrentes só com fonte e data.
- Postar no Reddit por conta própria: entregamos o roteiro, o dono posta.

## Decisões (o dono delegou: "você que sabe")

- **Perda em R$: opção A.** R$ só com os números do usuário (calculadora no relatório); sem eles,
  impacto alto/médio/baixo. Contrato: `Issue.impact`, `Issue.advisory`, `AuditReport.coverage`
  em `src/lib/report-types.ts`.
- **Design: direção (b) "noite e papel".** Mesma marca (H°, Fraunces, Hanken, latão), superfície
  escura para marca e clara para leitura (relatório, preços, guias, painel), cores de gravidade
  próprias (terracota, âmbar, sálvia), corte diagonal só no botão principal e na transição.
- **Versão em inglês com o mesmo cuidado** que a brasileira.

## Etapas

1. **Motor confiável** (sem mudança visual): nota justa, fim dos falsos positivos e das correções
   perigosas, crawler correto (HEAD→GET, idioma, subdomínios, ordem do sitemap, TTFB), impacto no
   lugar do R$ chutado. Validação: rodar de novo nos 16 sites e verificar cada achado.
2. **Site honesto e exemplar**: textos sem promessa exagerada, metadados no `<head>`, `/bot`,
   OG em inglês, segurança (open redirect, mensagens injetáveis), bugs do resultado (relatório falso
   quando a rede cai, "Criar conta" abrindo o login), página Sobre com o fundador.
3. **Home, resultado e preços que convertem**, já no visual "noite e papel", com base de CSS/fontes
   unificada.
4. **Painel e conta**: plano, uso, cancelamento, chave de API, primeiro acesso guiado.
5. **Roteiro do lançamento**: onde, quando e o que postar (r/SideProject, Showoff Saturday do
   r/webdev, thread semanal do r/SaaS, TabNews; não postar a ferramenta no r/SEO).

## Pendências que dependem do dono

- Nome, foto e links do fundador para a página Sobre e a política de privacidade (LGPD).
- Depoimentos reais de usuários, se houver.
- Limites dos planos (Starter "ilimitadas" contra Pro "200/mês") — por ora o texto é harmonizado
  sem mudar limites.

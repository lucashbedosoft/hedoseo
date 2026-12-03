# Plano de redesign do Hedoseo

Capturas citadas: `/tmp/claude-0/-home-user-hedoseo/cc79f386-f54b-5c56-a387-93e97dca9292/scratchpad/shots/` (subpastas `home/`, `auditoria/`, `precos-audit/`, `conta/`, `conteudo/`).
Esforço: **P** = até 1 dia, **M** = 2 a 5 dias, **G** = 1 a 3 semanas. Os prazos são estimativas.
Etiquetas: [BUG] erro de funcionamento · [SEG] segurança · [A11Y] acessibilidade · [CONV] conversão · [MOBILE] celular · [PERF] velocidade · [COPY] texto · [SEO] busca.

---

## 1. Diagnóstico em 5 linhas

1. **O produto está à frente.** Nenhum dos 19 concorrentes pesquisados junta quatro coisas que o Hedoseo já tem: correção pronta com os dados reais do site, perda em R$ por problema, GEO no plano grátis e preço em real. O Starter custa cerca de 15 vezes menos que o plano mais barato do Semrush que faz auditoria (US$ 139, cerca de R$ 777).
2. **A vitrine está atrás.** O campo de URL fica abaixo da primeira tela (y=1129 no computador e y=1471 no celular). Semrush, Seobility, RD Station e AIOSEO põem esse campo no topo. Além disso, a home e /precos não têm nenhuma prova social, FAQ ou garantia visível.
3. **O momento de maior interesse tem erros que derrubam a confiança.** Se a rede cai, a tela mostra um relatório inventado (`src/lib/run-audit.ts:43-46`, confirmado). O 1º problema "crítico" pode ser uma página do shopify.com. Toda loja Shopify recebe um falso alerta de "R$ 5.300/mês".
4. **Depois do resultado, o caminho até a assinatura se perde.** O botão "Criar conta" abre a aba de login. A URL auditada não segue para o painel. O relatório some ao recarregar a página. O aviso de cota não tem botão de upgrade, e o painel não mostra plano nem uso.
5. **A identidade visual é um ativo.** É a única do nicho fora do padrão SaaS azul. Mas ela existe em 3 menus, 3 rodapés, 2 conjuntos de fontes e 3 versões do relatório (home em JS puro, `/auditoria` e painel). Por isso cada melhoria custa 2 ou 3 vezes mais do que deveria.

---

## 2. As 10 mudanças de maior impacto (conversão primeiro)

### 1. Campo de URL no topo da home, com uma promessa clara
- **O que muda:** o campo "cole seu site" entra no lugar dos botões "Analisar meu site grátis / Ver planos". Logo abaixo dele ficam:
  - uma linha de garantias: "Grátis, sem cadastro · resultado em ~30 s · até 25 páginas";
  - uma lista "Você vai ver": nota 0-100, perda em R$, os 3 problemas mais urgentes com a correção e o checklist para ChatGPT e Gemini.
- O H1 passa a falar de resultado e a usar a palavra-chave. Exemplo: "Auditoria de SEO grátis: veja o que tira seu site do Google e receba a correção pronta". O eyebrow em inglês "Search Engine Optimization" sai.
- **Por quê:** Semrush, Seobility, RD Station e AIOSEO/WPBeginner põem o campo no topo, e Semrush e Sitechecker repetem "sem cadastro" colado nele. Hoje há cerca de 540 px de espaço vazio entre o botão do topo e o campo (`.hero-in` com padding-bottom de 150 px e `.cta-in` com padding-top de 200 px). O `<title>` já mira "Auditoria de SEO grátis", mas o H1 não contém esse termo.
- **Esforço:** M.
- **Páginas:** `public/landing.html`, `public/landing-en.html` e o topo de `/auditoria` (mesma microcopy).

### 2. Resultado confiável (corrigir os erros que derrubam a confiança)
- **O que muda:**
  - o relatório de exemplo só aparece em desenvolvimento. Em produção, uma queda de rede mostra "A conexão caiu, tente de novo";
  - o robô descarta páginas que redirecionam para outro domínio e ignora páginas de login, carrinho e checkout;
  - o alerta "robots.txt bloqueia JS" deixa de disparar por causa do pixel da Shopify (`/cdn/wpm/`);
  - o texto para de escrever "página(s)" e para de contar robots.txt e sitemap como páginas;
  - URLs longas param de estourar a largura da tela no celular (hoje 413 px em uma tela de 390).
- **Por quê:** é o primeiro contato com o produto. Um "crítico" que aponta para `shopify.com/authentication/...` (captura `home/audit/br_rep0.png`) ou um relatório falso (`auditoria/m_netfail_mock_report.png`) faz o visitante desistir para sempre.
- **Esforço:** P a M.
- **Páginas:** resultado da home, `/auditoria` e painel. Arquivos: `src/lib/run-audit.ts`, `src/lib/crawler/crawler.ts`, `src/lib/checks/site-structure.ts:139-151`, `src/lib/plan-advice.ts:35,40`.

### 3. Um resultado que vende: "Comece por aqui" no topo
- **O que muda:** logo abaixo da nota e da perda em R$ entra um bloco com os 3 problemas que mais custam e a correção grátis de amostra **já aberta**, com o código e o botão Copiar.
  - O texto de recomendação de plano, que a API já envia e a tela ignora (ex.: "o Starter compensa para este site: 1 crítico com correção pronta…"), aparece junto com o botão "Corrigir tudo com o Starter, R$ 50/mês".
  - A lista trancada fica com no máximo 6 linhas, mais uma linha "+39 problemas".
  - A perda em R$ mostra a faixa e um link "Como calculamos", com visitas, conversão e ticket médio editáveis.
- **Por quê:** hoje a única correção liberada é o item 11 de 26. No celular, a lista só começa depois de 3 telas, e o resultado da home tem até 6.809 px antes do pedido de cadastro. Um café pequeno vê "R$ 13.775/mês" sem saber de onde veio esse número. SEOptimer e Semrush abrem com os problemas prioritários.
- **Esforço:** M.
- **Páginas:** resultado da home (`render()` em `landing.html` ~1097-1140), `src/components/report/Report.tsx` e `AuditPage.tsx`.

### 4. Um caminho sem quebras do resultado até a assinatura
- **O que muda:**
  - "Criar conta grátis" abre a aba Criar conta (`/entrar?modo=criar`) e leva junto a URL auditada;
  - depois do cadastro, o relatório já está salvo e o painel abre nele;
  - `/auditoria?url=` passa a funcionar como link direto;
  - quem assina sem estar logado informa o e-mail antes de ir à Kiwify;
  - a página de retorno consulta a cada 5 s se o plano foi liberado e avisa: "use o MESMO e-mail da compra";
  - entra o botão "Entrar com Google".
- **Por quê:** a Ahrefs transforma o domínio digitado no topo em projeto já no cadastro. Hoje o lead cai na tela "Bem-vindo de volta" e depois vê um painel vazio. Pagar com outro e-mail deixa o plano solto e vira pedido de suporte.
- **Esforço:** M (Google: M à parte).
- **Páginas:** gate da home, `/entrar` (`LoginView.tsx`), `/painel` (`DashboardHome.tsx`, `components.tsx:66`), `/precos` (`CheckoutButtons.tsx`), `/assinatura/retorno`.

### 5. Confiança: prova real, garantia e FAQ
- **O que muda:**
  - uma faixa com números **reais** tirados do banco (auditorias feitas, problemas encontrados) e 2 ou 3 depoimentos de usuários beta com nome e site;
  - selos "Feito no Brasil · Pix sem IOF · Cancele quando quiser · 7 dias para desistir com reembolso". O direito de 7 dias já está nos Termos (`termos/page.tsx`, seção 5);
  - uma FAQ com 8 perguntas, com marcação FAQPage para o Google;
  - um rodapé com CNPJ, e-mail de contato, Termos e Privacidade em todas as páginas;
  - em `/sobre`, a foto e o nome do responsável.
- **Por quê:** a home e /precos têm zero prova. O SEONext (concorrente nacional) mostra 6 logos e 3 depoimentos, a Sitechecker mostra "G2 4,6" e garantia de 48 h, e Semrush, AIOSEO e SEONext têm FAQ. O rodapé de `/precos` (`src/components/hedo/chrome.tsx:100-120`) não tem Termos nem Privacidade, e é justamente a página que leva ao pagamento.
- **Esforço:** M. Não publicar números nem depoimentos inventados.
- **Páginas:** home, `/precos`, `/sobre` e os rodapés.

### 6. Página de preços que fecha a venda
- **O que muda:**
  - o topo fica compacto (no máximo 360 px) e os 4 planos aparecem na primeira tela;
  - um seletor "Mensal | Anual −35%" fica acima dos cartões;
  - no anual, o número grande vira "R$ 32,50/mês", com "R$ 50" riscado e "R$ 390 cobrados 1x por ano";
  - o Starter recebe o selo "Recomendado" no lugar de "Para começar";
  - "7 dias para desistir · Pix ou cartão" aparece sob cada botão;
  - uma faixa "Todos os planos incluem" fica acima dos cartões;
  - um bloco "Quanto custa lá fora": "mais de 10 vezes menos que o plano mais barato do Semrush com auditoria", com rodapé de fonte, data, câmbio e escopo. Sem logo, conforme o art. 32 do CONAR;
  - as seções repetidas saem: "só uma melhoria simples, como amostra" aparece 8 vezes.
- **Decisão do dono:** Pro e Agência parecem ter MENOS auditorias que o Starter (ilimitadas, contra 200 e 1.000). A sugestão é mostrar "Ilimitadas (uso justo)" em todos.
- **Por quê:** hoje o 1º preço fica em ~956 px e o 1º "Assinar" em ~1.700 px. A página tem 7.100 px no computador e 12.700 no celular.
- **Esforço:** M.
- **Páginas:** `src/app/(pt)/precos/PricingView.tsx` e `copy.tsx`, `/en/pricing`, e a seção de planos da home.

### 7. Cotas e upgrade no momento certo
- **O que muda:**
  - o aviso de cota esgotada (402) vira um cartão: "O Grátis analisa 1 site por mês. Você já usou com example.com", com os botões "Assinar Starter", "Reabrir o relatório anterior" e "Entrar";
  - um contador "4 de 5 análises grátis restantes" aparece sob o campo;
  - nasce a área `/painel/conta`: plano, próxima cobrança, uso, cancelar, chave de API, trocar senha e excluir conta.
- **Por quê:** hoje esse aviso é uma linha dourada sem botão (`auditoria/d_quota_03_error.png`, `conta/d_painel_home_erro_cota.png`), e a API já manda o link de upgrade (`api/audit/route.ts:80-96`). As rotas `/api/billing/status`, `/api/billing/cancel` e `/api/account` existem e nenhuma tela as usa. Semrush e Seobility mostram quanto resta.
- **Decisão do dono:** quem testa um site de exemplo gasta o "1 site do mês". Vale contar o site só a partir da 2ª auditoria.
- **Esforço:** P para o cartão e o contador, G para `/painel/conta`.
- **Páginas:** `/auditoria`, `/painel`, nova `/painel/conta`.

### 8. Um relatório que fica: salvar, PDF e link
- **O que muda:**
  - fase 1: o relatório sobrevive a recarregar a página;
  - fase 2: botão "Baixar PDF", com versão clara para impressão;
  - fase 3: link público só de leitura (`/r/<código>`) e PDF com a logo do cliente no plano Agência. Esse PDF é o "white label", hoje marcado como "em breve".
- **Por quê:** é o que o freelancer e a agência entregam ao cliente. SEOptimer (US$ 39), Seobility, SE Ranking e Sitechecker vendem isso. Sem esse recurso, o Agência de R$ 297 é "caro pelo que entrega" (pesquisa de preços).
- **Esforço:** P na fase 1, M na fase 2, G na fase 3.
- **Páginas:** `/auditoria`, `/painel/sites/[id]`, `/precos` (atualizar o item "Em breve").

### 9. Home mais curta, leve e fácil de navegar
- **O que muda:**
  - "Como funciona" cai de 5 para 4 etapas e de 3.924 px para ~2.400 (hoje é 52% da página);
  - um cabeçalho fixo compacto aparece no computador, com "Analisar grátis";
  - uma faixa final repete o campo de URL;
  - no celular, o globo para quando sai da tela e a animação de digitação deixa de rodar escondida (hoje ocupa 100% da CPU de um celular médio);
  - corrigir a troca de fonte que move a tela (CLS 0,143);
  - as páginas React ganham o mesmo menu de celular da home (hoje mostram só "Planos" e "Entrar").
- **Por quê:** os preços só aparecem em y=6524. No computador, depois do topo, não há menu nem botão por 6.700 px. Toques atrasados no celular prejudicam a nota de velocidade do Google (INP).
- **Esforço:** M.
- **Páginas:** home PT/EN, `src/components/site/Shell.tsx`, `src/components/hedo/chrome.tsx`, `hedo.css:279-284`.

### 10. Vender GEO e perda em R$ como posição de marca
- **O que muda:**
  - uma seção na home: "Seu site aparece no ChatGPT, Gemini e Claude?";
  - o resultado do GEO vira uma nota 0-100 ao lado da nota de SEO, com destaque "bloqueado para IA" quando GPTBot ou ClaudeBot estão barrados;
  - corrigir a contradição atual: "Busca com IA 92" ao lado de "GEO 3/5";
  - depois, mini-ferramentas grátis: verificador de llms.txt, teste do robots.txt para robôs de IA e "Seu site aparece no ChatGPT?".
- **Por quê:** SEOptimer, SEONext, Semrush e Sitechecker vendem IA no título. Ahrefs tem a "AI Discoverability Score" e Semrush tem "Blocked from AI Search". O Hedoseo já entrega GEO no plano grátis, mas só o mostra no resultado. O Aihoo (BR) cobra R$ 697/mês por GEO. SE Ranking e Otterly captam visitas com ferramentas pequenas.
- **Esforço:** M para a seção e a nota, G para as mini-ferramentas.
- **Páginas:** home, `Report.tsx`, novas páginas `/ferramentas/*`.

---

## 3. Três direções de design

**Custo comum às três.** Hoje há dois sistemas de CSS e três versões de muita coisa:
- `public/landing.html` (98 KB, com ~39 KB de CSS embutido) e `landing-en.html` (96 KB) são cópias quase iguais;
- `hedo.css` (28 KB), `app.css` (21 KB), `site.css` e `auth.css` repetem 85 seletores da home;
- `globals.css` ainda carrega o tema antigo (fundo `#05040d`, Inter e Space Grotesk);
- a home baixa fontes de `/fonts/*.woff2` e as páginas React baixam outras pelo `next/font/google` (~180 KB baixados de novo);
- o resultado da home é desenhado por um `render()` próprio em JS puro, uma 3ª versão do relatório.

Por isso a EN ainda fala em Mercado Pago (o checkout é Kiwify), o rodapé da home lista guias antigos e "Assinar o Agência" está errado em dois lugares. **Qualquer direção precisa começar unificando tokens, cabeçalho, rodapé e fontes**, senão cada ajuste custa 3 vezes.

### (a) Manter a identidade atual e polir
- **Home:** o topo continua escuro, em Fraunces, com o globo. O H1 novo e o campo de URL (borda latão, botão marfim com corte diagonal) ficam à esquerda. O globo diminui para ~420 px à direita e, no celular, vira fundo com 50% de opacidade atrás do texto. Ordem: "Você vai ver" → Como funciona (4 etapas) → planos com seletor → prova → FAQ → CTA final.
- **Relatório:** os mesmos cartões escuros (captura `auditoria/d_br_04_report_00.png`), mais o bloco "Comece por aqui", uma nota em anel dourado e uma cor de erro própria (terracota `#d98b6f`), deixando de usar dourado como alerta.
- **Ganha:** é a mais rápida (cerca de 2 a 3 semanas a menos que a b), não tem risco de marca e aproveita OG e capturas atuais.
- **Perde:**
  - relatórios de 5.000 a 6.800 px e tabelas densas em fundo escuro cansam a leitura;
  - vários textos já estão no limite de contraste (itens "não incluso" em 3,1:1, placeholder do login em 2,5:1);
  - o PDF exige um tema claro de qualquer jeito, então o trabalho só é adiado;
  - a home estática continua separada do React.

### (b) Evoluir a identidade: "noite e papel" (RECOMENDADA)
Mesma marca (logo H°, Fraunces nos títulos, Hanken no texto, latão como acento), com **duas superfícies**:
- **Noite** (`#141311`): para os momentos de marca. Topo da home, cabeçalhos, CTAs e faixa final.
- **Papel** (marfim claro): para o que se lê e se usa. Corpo do relatório, preços, guias e painel. O latão é escurecido para leitura no claro (conferir 4,5:1).
- **Cores com significado próprio:** terracota (crítico), âmbar (atenção), sálvia (ok), todas separadas do latão.
- **Números alinhados** (tabular) em notas e preços.
- **O corte diagonal** fica reservado a 2 assinaturas: o botão principal e a passagem noite → papel.

- **Home:** o topo continua noite. A metade direita deixa de ser só o globo e mostra um **recorte real do relatório**: nota 77 em anel, "Você pode estar perdendo R$ 2.700/mês" e um problema com o código e o botão Copiar. O globo vira fundo suave atrás desse cartão. O campo de URL fica logo abaixo do H1. Na primeira rolagem entra uma faixa papel com "Você vai ver", números reais e os selos (Pix sem IOF, feito no Brasil, 7 dias de garantia). Depois vêm Como funciona em 4 blocos, alternando noite e papel, planos em papel, FAQ em papel e o CTA final em noite.
- **Relatório:** o cabeçalho é noite: domínio em Fraunces, selos "Shopify" e "25 de 140+ páginas", nota em anel, faixa de R$ com "Como calculamos" e nota GEO. O corpo é papel: "Comece por aqui", com a correção grátis aberta num bloco de código escuro (lembra um editor e contrasta no papel); depois a lista com filtros, busca e "14 melhorias menores agrupadas", GEO e o cartão "próximo passo". A mesma folha vira PDF (já é clara), e o white label só troca o cabeçalho.
- **Painel:** papel por padrão (é ferramenta de trabalho), com um cabeçalho de aplicativo noite e compacto: Meus sites, Conta, selo do plano.
- **Ganha:**
  - leitura melhor nas telas longas;
  - PDF e white label quase de graça;
  - mostra o produto no topo, como Peec e Ahrefs;
  - cores de alerta que não brigam com a marca;
  - pode ser entregue por partes sem quebrar o resto.
- **Perde:**
  - dá mais trabalho que a (a): definir e testar o tema papel, revisar contrastes, refazer capturas e OG;
  - se a passagem noite/papel for mal feita, parece "dois sites".
- **Sobre os dois CSS:** esta direção é o momento de pagar a dívida.
  1. Tokens, botões, cabeçalho e rodapé vão para um arquivo único (`public/hedo-base.css`), importado pelo `hedo.css`.
  2. Os ícones e a logo vão para `src/components/hedo/icons.tsx`.
  3. As fontes passam a ser só os arquivos de `/public/fonts` (via `next/font/local`).
  4. **A home migra para uma página Next estática.** Ela já vai ser reconstruída no topo e no resultado, então isso permite reaproveitar o `Report.tsx` no resultado da home, o dicionário de `src/lib/i18n.ts` para PT/EN e o mesmo cabeçalho e rodapé. O globo continua como script leve carregado depois.
  - Meta: manter o LCP do computador perto dos 176 ms atuais. Medir antes e depois.
  - Alternativa mais barata, se a migração assustar: gerar `landing.html` e `landing-en.html` de um único modelo com dicionário (script em `scripts/`).

### (c) Redesign completo em outra linguagem visual
- **Como ficaria:** fundo branco, uma sans só (Inter ou Geist), verde ou azul, componentes prontos em Tailwind. A home teria campo grande centralizado e um screenshot do painel. O relatório seguiria o estilo Semrush, com medidor e abas.
- **Ganha:** uma base nova e única em Tailwind (acaba o CSS duplicado de uma vez), uma aparência familiar de "SaaS confiável" e mais facilidade para outra pessoa manter.
- **Perde:**
  - joga fora o único diferencial visual do nicho. As pesquisas BR e global apontam a identidade escura/serifada como vantagem contra "o template SaaS azul de todos os concorrentes";
  - custa de 4 a 8 semanas sem melhorar a conversão;
  - os problemas de conversão não vêm da linguagem visual. Vêm do campo abaixo da dobra, da falta de prova, dos bugs no resultado e das quebras no cadastro;
  - exige refazer tudo: guias, OG e capturas;
  - tem risco de perder velocidade.
- **Não recomendo.**

**Recomendação:** a direção **(b)**, feita em cima da (a). Primeiro vêm as mudanças que valem em qualquer direção (etapas 0 a 2 abaixo). Depois vêm a base unificada e o tema "papel", página por página.

---

## 4. Correções por página

### Home (`public/landing.html` e `landing-en.html`)
- [CONV] Campo de URL abaixo da dobra (y=1129 computador, y=1471 celular). Levar para o topo. M
- [COPY] H1 genérico, sem "auditoria de SEO grátis", e eyebrow em inglês (linhas 590-592). P
- [CONV] Faltam prova social, FAQ e CTA final; `</main>` termina logo depois dos planos (linha 896). M
- [CONV] Faltam "sem cadastro", tempo, número de páginas e número de verificações (o relatório já tem `checksRun` = 210) junto ao campo. P
- [UX] "Como funciona" ocupa 3.924 px (`.step` com min-height de 78vh, linha 178). Juntar as etapas 02 e 05 e baixar para 52vh. M
- [UX] Sem cabeçalho fixo no computador (`.top` absoluto, linha 109). P
- [PERF][MOBILE][BUG] Globo e digitação usam 100% da CPU no celular, e o prompt da etapa 02 continua digitando fora da tela: o observador `visIO` do celular nunca chama `stopVis`. M
- [PERF] CLS de 0,143 na troca Georgia → Fraunces e 183 KB de fontes. Criar fonte reserva calibrada e subset. M
- [CONV] Planos: a grade começa em y=6524, o seletor anual é um link de texto (linha 893), o Starter "ilimitado" convive com o Pro "200/mês" (linha 873), e o cartão Grátis promete 25 páginas enquanto a análise anônima rastreia 30 (`types.ts:282`). P
- [COPY] "Assinar o Agência" deve virar "Assinar o plano Agência". P
- [VISUAL] Rodapé: 13 links quebrados em 3 linhas, faltam 3 guias, sem CNPJ e sem contato (linhas 902-923). P
- [MOBILE] O menu não tem o CTA principal, tem "Início" sobrando e "07 EN" ilegível. P
- [MOBILE] O globo desperdiça ~420 px no topo do celular (`padding-bottom:108vw`, linha 470). P
- [A11Y] Itens "não incluso" com contraste de 3,10:1 (linha 286), etapas inativas com opacidade .28 e texto do gráfico em ~8,5 px no celular. P
- [A11Y] Abas de prompt sem `tabpanel`/`aria-controls`/setas. "Ver o plano anual" é um link com papel de botão que não responde à barra de espaço. Elementos ainda invisíveis recebem foco pelo Tab. P
- [VISUAL] O gráfico de monitoramento mostra "76" sozinho por 2 s antes da linha. P
- [BUG] Versão EN: fala em Mercado Pago (linha 767, o checkout é Kiwify), oferece Pix ao estrangeiro, o anual manda para outra página e os `data-checkout` não têm o id do plano. M

### Resultado da auditoria grátis (dentro da home)
- [BUG] O robô aceita página que redirecionou para outro domínio (`crawler.ts`, laço por volta da linha 108). Login, carrinho e checkout viram "links quebrados". P
- [BUG][MOBILE] Overflow horizontal (`.issue p` sem quebra de palavra) e URLs com token OAuth de 12 linhas. Encurtar para o caminho, com no máximo 60 caracteres. P
- [CONV] 23 a 45 itens trancados antes do cadastro, sem botão para o Starter. M
- [VISUAL] As linhas diagonais `svg.cta-lines` atravessam o resultado. P
- [VISUAL] As barras borradas `.lock-rows` sujam o campo de e-mail. P
- [COPY] Perda em R$ sem premissas: o `render()` ignora `loss.headline` (linha 1101). M
- [BUG][COPY] "1 problema(s) crítico(s) em 5 página(s)" com 1 página analisada (`plan-advice.ts:35,40`, `leads.ts:96`, `email.ts:40`). P
- [UX] Os erros ignoram `title` e `hint` e usam a mesma cor da marca. O 429 não diz o tempo, apesar do header Retry-After. Falha de DNS consome a cota (`api/audit/free/route.ts:49`). O texto manda "falar pelo e-mail do rodapé", que não existe. P
- [UX] Notas por categoria sem cor de alerta e sem ordenação da pior para a melhor. P
- [BUG] "Criar conta grátis" leva a `/entrar` sem `modo=criar` e cai na aba "Bem-vindo de volta". P

### Auditoria e relatório (`/auditoria`: `AuditPage.tsx`, `Report.tsx`, `run-audit.ts`, `app.css`)
- [BUG] Relatório falso em produção quando a rede falha (`run-audit.ts:43-46`). Mostrar o mock só em desenvolvimento. P
- [CONV] O plano Grátis permite 1 site por mês, e o 402 aparece sem CTA. `run-audit.ts:39-41` descarta `upgradeUrl`, `usage` e `code`. M
- [UX] O relatório some ao recarregar (fica só em `useState`) e ignora `saved.siteId`. P (sessionStorage), depois M/G (PDF e link)
- [UX] O progresso é encenado: barra de 45 s até 94%, que parece travada depois de ~22 s (`app.css:61-66`). P no mínimo (cronômetro e mensagens aos 30 s e 60 s), G para progresso real via streaming
- [CONV] A correção grátis aparece no meio da lista (item 11 de 26). Criar "Comece por aqui" com ela aberta. M
- [CONV] `planAdvice`, `checksRun` e as premissas da perda chegam da API e não aparecem. P
- [COPY] Precisão falsa: "R$ 22.925" para nota 77 e "R$ 8/mês" em vários avisos. Mostrar a faixa e "impacto baixo" abaixo de R$ 20. M
- [BUG] O subtítulo diz "em ordem de impacto", mas a lista é ordenada por gravidade (`Report.tsx:247`). Adicionar um seletor de ordenação. P
- [BUG] Falso positivo em toda loja Shopify: "robots.txt bloqueia JS", com dica de WordPress (`checks/site-structure.ts:139-151`). Mostrar o arquivo e a regra que causaram o alerta. M
- [UX] Sem busca e sem filtro por categoria; a aba "Crítico 0" fica ativa vazia; 14 avisos iguais seguidos. M
- [BUG][VISUAL] Corte da nota diferente entre rótulo (85/70/50, `report-meta.ts`) e cor (85/60, `Report.tsx:50`): 77 aparece "Bom" em âmbar. Criar uma função única e uma nota em anel. P + M
- [COPY] Vocabulário misturado (Aviso, melhoria, importante, atenção). "Busca com IA 92" contra "GEO 3/5". A etiqueta "Corrigir" usa dourado. P
- [CONV] O bloco trancado não diz o que está trancado ("25 trechos prontos"), e o CTA perde o relatório depois do pagamento. M
- [BUG] "E mais 80 páginas" conta imagens, não páginas. Falta "Copiar todos". P
- [MOBILE] O botão Copiar cobre o prompt (`hedo.css:220`), as URLs são cortadas no domínio e "Nova análise" ocupa a largura toda acima do R$. P
- [UX] Erro de DNS mostrado como parágrafo dourado, sem botões "Tentar de novo" ou "Tentar com www". P
- [CONV] O relatório termina sem próximo passo (reanalisar, monitorar, salvar). P
- [CONV] `?url=` é ignorado (sem link direto a partir de guias, e-mails e anúncios). P
- [CONV] O cabeçalho não mostra a plataforma detectada nem "25 de 140+ páginas (limite do Grátis)". M
- [A11Y] Abas sem o padrão completo. Nome acessível colado ("CríticoA versão…"). Foco perdido quando o relatório carrega. "Copiado" não é anunciado. Passos pendentes com contraste de 2,39:1. P
- [UX] "Analisar grátis" no topo da própria página de análise. Trocar por "Ver planos" ou "Desbloquear". P

### Preços (`/precos` e `/en/pricing`)
- [CONV] Nenhum preço na primeira tela: 1º cartão em ~956 px, botão em ~1.700 px; no celular, botão em ~2.030 px. M
- [CONV] Sem FAQ, garantia e cancelamento visíveis; os 7 dias aparecem só nos Termos. M
- [CONV] Zero prova social. M
- [CONV] Pro e Agência com MENOS auditorias que o Starter; o "Qual escolher" fala em ">200 auditorias" (`copy.tsx:171`). P (decisão)
- [CONV] No anual, o preço cheio aparece grande e "R$ 32,50/mês" fica numa nota de 13,5 px. P
- [CONV] Sem âncora de valor: falta a comparação com a perda em R$, com a consultoria (R$ 2.500 a 5.000) e com as ferramentas em dólar. P
- [UX] Página repetitiva: a mesma frase 8 vezes; as seções "Do diagnóstico à correção" e "Assine só se fizer sentido" repetem os cartões. Meta: ~4.500 px no computador e ~8.000 px no celular. M
- [MOBILE] A tabela não tem cabeçalho fixo, 6 de 16 linhas são iguais e não há preço nem botão no fim. M
- [MOBILE] Sem barra fixa "Starter · R$ 50 [Assinar]" numa página de 12.700 px. P
- [BUG] Quem assina deslogado vai à Kiwify sem e-mail, e o plano pode não ser vinculado. M
- [CONV] Selo "Para começar" fraco e botão ~700 px abaixo do preço. P
- [COPY] "Assinar o Agência" (`CheckoutButtons.tsx:14`). P
- [VISUAL] Botões quebram em 2 linhas (PT anual até 1280 px; EN já em 1440 px). P
- [COPY][BUG] Promete "4 versões de prompt", mas mostra 3 abas: falta "Servidor" em `examplePrompts.ts`. P
- [COPY] Não diz que o Pix não renova sozinho (bom argumento para quem tem medo de assinatura). P
- [CONV] Rodapé sem Termos e Privacidade (SiteFoot). P
- [CONV] O cartão Grátis pede cadastro (`/entrar`) em vez de "Analisar grátis" (`/auditoria`). P
- [COPY] O Starter lista "Perda em R$", que o Grátis também tem. O ganho 03 compara o Pro com o Grátis. "Relatórios com a sua marca — Em breve" aparece como item de venda. P
- [A11Y] Abas sem navegação por setas (`PromptTabs.tsx`). P
- [PERF] A troca mensal/anual vai ao servidor a cada clique (página force-dynamic). M
- [SEO] Sem FAQPage; H1 sem "preços"; `LOCKED_FIX_MESSAGE_EN` duplicado em `copy.tsx:683`. P

### Login, cadastro e senha (`/entrar`, `/entrar/senha`)
- [SEG] Open redirect: `?next=/\evil.com` passa no filtro (`actions.ts:48`, `LoginView.tsx:86`, `auth/callback/route.ts:16`, confirmado). Centralizar numa função que confere a origem. P
- [SEG] Texto arbitrário injetável via `?erro=` e `?info=` (`LoginView.tsx:137`, `PasswordView.tsx:46`). Trocar por códigos. P
- [CONV] Sem "Entrar com Google" e sem link mágico. M
- [UX] Botões sem estado "Entrando…" (permitem clique duplo). P
- [A11Y] A regra da senha fica só no placeholder. Placeholder com 2,5:1 e borda com 1,7:1 (`auth.css:48,52`). Sem "mostrar senha". Erros não ligados ao campo. Validação nativa no idioma do navegador. P
- [BUG][MOBILE] O cartão fica 24 px por baixo do cabeçalho (`auth.css:68`). P
- [COPY] "Crie uma senha nova" no passo que só envia o link; o formulário continua na tela depois do envio. P
- [CONV] Texto de apoio genérico, sem "Ao criar conta você concorda com Termos e Privacidade". O h2 vem antes do h1. P

### Painel (`/painel` e `/painel/sites/[id]`)
- [UX] Não existe área de Conta e Plano (plano, uso, renovação, cancelamento, chave de API). G
- [CONV] Primeiro acesso é uma linha cinza ("Nenhum site ainda"). Depois da 1ª auditoria, a tela fica na lista em vez de abrir o relatório. M
- [CONV] Erro de cota dourado e sem botão; o limite "1 site" não aparece. P
- [BUG] Os toggles e "Remover site" não tratam erro, e não há `error.tsx` no painel (uma falha derruba a página). P
- [BUG] `res.json()` sobre um 502/504 mostra "Unexpected token '<'" (`components.tsx:63`). P
- [BUG] Falha no banco aparece como "Nenhum site" ou como 404 (`DashboardHome.tsx:80-85`, `SiteView.tsx:96`). P
- [UX] Diz "até 1 min", mas os planos pagos rastreiam por até 120 a 270 s, sem progresso. Reaproveitar o `Scanning`. M
- [VISUAL] A lista de sites não mostra R$ em risco nem selo de críticos; o delta tem 13 px; não há ordenação nem busca (ruim para 50 sites). M
- [CONSISTÊNCIA] Usa o cabeçalho de marketing dentro do app; o bloco do e-mail fica "flutuando" (`app.css:35`). M
- [BUG][PERF] A contagem do histórico é limitada a 1.000 auditorias: "20 no histórico" em vez de 52 (`DashboardHome.tsx:83`). M
- [UX] Sem trocar senha, exportar dados ou excluir a conta (LGPD art. 18). M
- [UX] O alerta por e-mail pode ser ligado com a reauditoria semanal desligada. Falta "Próxima reauditoria: seg 08/12". P
- [UX] "Remover site" fica em destaque ao lado dos toggles. P
- [CONV] Upsell fraco do monitoramento semanal no Grátis. P
- [VISUAL] Skeleton igual nas duas telas. P
- [SEO] Título "Painel — Hedoseo | Hedoseo", igual para todos os sites. P
- [A11Y] Delta sem texto para leitor de tela ("+3" sem contexto). P
- Página do site:
  - [UX] só compara a última auditoria com a anterior, e o histórico não abre auditorias antigas. G
  - [VISUAL] gráfico sem eixos nem datas, com escala exagerada, achatado no celular e sumido com 1 auditoria. M
  - [UX] histórico depois de ~5.000 px de relatório. Criar abas Resumo, Problemas, Histórico e Configurações. M
  - [MOBILE] tabela cortada sem sinal de rolagem. P
  - [CONV] sem PDF nem link para agências. G

### Retorno da assinatura (`/assinatura/retorno`)
- [UX] Página estática. Consultar `/api/billing/status` até o plano ser confirmado e orientar a criar ou entrar com o MESMO e-mail da compra. M

### Guias (`/guia` e `/en/guides`)
- [MOBILE] Sem menu de celular nas páginas React (`hedo.css:279-284`). M
- [BUG][MOBILE] O cabeçalho cobre a trilha e o eyebrow (`site.css:20` e `:70`: padding de 56 px contra um cabeçalho de 64). P
- [BUG] Listas sem marcador: o reset do Tailwind zera `list-style` (`site.css:43` fica sem efeito). O "Checklist de 25 itens" vira texto solto. P
- [CONV] Um único CTA, ~4.900 px abaixo no celular, sem barra fixa. M
- [VISUAL] Linhas de 84 caracteres. Limitar a 66ch. P
- [UX] Sem sumário, âncoras, tempo de leitura, autor ou data de publicação (`Prose.tsx:32`). M
- [SEO] EN sem `og:image`; `twitter:image` genérico; JSON-LD com `/og.jpg` e `publisher` apontando para `#org`, que só existe na home. P
- [SEO] Guias rasos (356 a 671 palavras), 6 de 9 sem link para outros guias; o guia de ferramentas não cita nem compara concorrentes. G
- [VISUAL] Índice em coluna única, sem trilhas nem destaque. M
- [CONV] O checklist poderia ser interativo e levar à auditoria. M
- [UX] Trilha visível incompleta em comparação com o JSON-LD. P

### Sobre, Termos, Privacidade e 404
- [CONV] `/sobre` sem pessoa, CNPJ ou CTA; o JSON-LD não tem `founder` nem `contactPoint`. M
- [UX] A 404 não tem campo de URL. P
- Termos e Privacidade: mesmos bugs de cabeçalho e de listas dos guias. P

### Global (cabeçalho, rodapé, CSS e fontes)
- [BUG] Entre 761 e 1000 px, o Shell esconde "Auditoria" por causa de `.nav a.hide-m:first-child` (`hedo.css:383`). P
- [CONSISTÊNCIA] 3 menus diferentes (home, Shell e SiteTop). O Shell mostra "Entrar" para quem já está logado. Criar uma lista única em `src/lib/nav.ts`. P
- [CONSISTÊNCIA] 3 rodapés (14, 8 e 6 links). Criar um único `SiteFooter` com Termos, Privacidade, contato e CNPJ. P/M
- [CONSISTÊNCIA] CSS embutido de ~39 KB repetido nas duas landings e 85 seletores duplicados no `hedo.css`; logo e seta copiados 3 vezes. G
- [PERF] Fontes diferentes na home e no React (~180 KB baixados de novo) e dois `fonts.ts` iguais. M
- [CONSISTÊNCIA] `globals.css` com fundo `#05040d`, `.glass` e `.text-gradient` sem uso, Inter e Space Grotesk. P
- [DOC] `docs/DECISIONS.md` diz Starter R$ 49 e Agência sem anual; o código usa R$ 50 e R$ 1.990/ano. P

---

## 5. Ordem de execução (etapas que podem ir ao ar sozinhas)

**Antes de começar:** registrar a situação atual de 4 números para comparar depois:
- % de visitantes da home que enviam uma URL (`track('audit_free')` já existe);
- % de auditorias que viram conta;
- % de contas que clicam em assinar (`checkout_click` já existe);
- % que pagam.

**Etapa 0: confiança e segurança (2 a 4 dias, tudo P)**
- Mock só em desenvolvimento; robô sem páginas de outro domínio; falso alerta da Shopify; overflow no celular; "(s)" e contagem de páginas.
- Open redirect e `?erro=` injetável.
- `modo=criar` no gate; listas sem marcador; cabeçalho cobrindo a trilha e o cartão de login.
- Rodapé React com Termos e Privacidade; "Assinar o plano Agência"; EN sem Mercado Pago.
- Entrega: nada visual muda, mas nenhum visitante vê mais um resultado errado.

**Etapa 1: home e resultado que convertem (1 a 2 semanas)**
- Na identidade atual (a): campo no topo, H1 novo, microcopy de garantias, "Você vai ver".
- Resultado com "Comece por aqui", botão Starter, trancados resumidos, premissas da perda e cartões de erro e de cota.
- Cabeçalho fixo, "Como funciona" com 4 etapas, CTA final, globo leve no celular e correção do CLS.
- Entrega: home nova em PT e EN. Comparar o 1º e o 2º número.

**Etapa 2: preços e confiança (1 semana)**
- `/precos` reestruturada (planos na 1ª tela, anual por mês, "Recomendado", garantia sob o botão, "Todos os planos incluem", "Quanto custa lá fora", FAQ com FAQPage, barra fixa no celular, e-mail antes do checkout).
- `/sobre` com o responsável; faixa de prova com números reais. Pedir depoimentos aos usuários atuais já no início desta etapa.
- Decisões do dono antes desta etapa: auditorias "ilimitadas" nos pagos, regra de 1 site no Grátis, Grátis com 25 ou 100 páginas e teste de 7 dias com tudo liberado.

**Etapa 3: base de design unificada (1 a 2 semanas, preparação da direção b)**
- Tokens e componentes num só lugar (`hedo-base.css`, `icons.tsx`), fontes únicas, menu e rodapé únicos.
- Menu de celular em todas as páginas; limpeza do `globals.css`.
- Tema "papel" e cores de alerta definidos e testados (contraste).
- Migrar a home para uma página Next estática que reaproveita o `Report.tsx` (ou, na versão barata, um modelo único PT/EN).
- Entrega: o site parece igual, mas cada mudança passa a ser feita em 1 lugar.

**Etapa 4: relatório v2 "noite e papel" (2 a 3 semanas)**
- Cabeçalho noite com nota em anel, selos de plataforma e de limite de páginas, nota GEO e "bloqueado para IA"; corpo papel.
- Filtros, busca, ordenação por perda e agrupamento de avisos.
- Progresso com cronômetro (o streaming real pode vir depois).
- Relatório salvo ao recarregar, `?url=` e PDF pela versão de impressão.
- Entrega: o mesmo relatório na home, em `/auditoria` e no painel.

**Etapa 5: conta e painel (2 a 3 semanas)**
- `/painel/conta` (plano, uso, cancelar, API, senha, excluir), primeiro acesso guiado, retorno da assinatura com verificação automática.
- Cabeçalho de app; lista de sites com R$ em risco e ordenação; página do site em abas; gráfico com eixos; comparar datas; `error.tsx`; "Entrar com Google".
- Entrega: o 3º e o 4º número melhoram e os pedidos de suporte caem.

**Etapa 6: agência e aquisição (contínua)**
- Link público e PDF com a marca do cliente (o white label sai do "em breve").
- Formulário de auditoria para a agência pôr no próprio site.
- Mini-ferramentas GEO grátis; guias com 1.200 a 2.000 palavras, sumário e CTA no meio; seção GEO na home.
- Depois, avaliar Google Search Console (perda em R$ com dados reais) e alerta por WhatsApp.
- Rever o preço do Agência só depois que o white label existir.

**Regra para todas as etapas:** não publicar números, depoimentos ou comparações sem fonte. A frase "mais de 10 vezes menos que o Semrush" leva nota com fonte, data e câmbio (US$ 139 contra R$ 50, PTAX de 02/12/2026).

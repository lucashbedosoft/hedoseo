/**
 * Guias de SEO em português. Cada um mira uma busca que quem precisa do Hedoseo faz no Google/Bing.
 * Formato do corpo: parágrafos separados por linha em branco, "## " para subtítulo e "- " para lista.
 */
import { PLANS } from "@/lib/billing/plans";

export interface Guia {
  slug: string;
  /** H1 da página */
  title: string;
  /** <title> quando o H1 passa de ~50 caracteres (o site soma " | Hedoseo" e o Google corta perto de 60) */
  seoTitle?: string;
  /** meta description (até ~155 caracteres) */
  description: string;
  /** busca principal que o guia mira */
  keyword: string;
  published: string;
  updated: string;
  body: string;
  faq: { q: string; a: string }[];
}

export const GUIAS: Guia[] = [
  {
    slug: "auditoria-de-seo",
    title: "Auditoria de SEO: o que é e como fazer passo a passo",
    seoTitle: "Auditoria de SEO: o que é e como fazer",
    description:
      "Aprenda a fazer uma auditoria de SEO completa: indexação, títulos, links, velocidade e dados estruturados. Com checklist e ferramenta grátis.",
    keyword: "auditoria de seo",
    published: "2026-12-01",
    updated: "2026-12-01",
    body: `Uma auditoria de SEO é uma revisão do seu site para descobrir o que impede o Google e o Bing de encontrar, entender e mostrar as suas páginas. Ela não traz visitas sozinha, mas mostra onde você está perdendo visitas que já poderia ter.

Neste guia você vê o que olhar, em que ordem, e como corrigir. Se preferir pular a parte manual, a [auditoria grátis da Hedoseo](/auditoria) faz todas essas verificações em cerca de um minuto.

## Quando fazer uma auditoria de SEO

- Quando o site é novo e ainda não aparece no Google.
- Depois de uma mudança grande: novo layout, troca de plataforma ou de domínio.
- Quando as visitas caem sem motivo claro.
- De forma contínua, pelo menos uma vez por mês, porque erros novos aparecem a cada página publicada.

## 1. Rastreamento: o Google consegue entrar no site?

Comece pelo básico. Abra seudominio.com.br/robots.txt e confira se não existe um "Disallow: /" bloqueando tudo. Veja se o arquivo aponta para o sitemap (linha "Sitemap:").

Depois abra o sitemap.xml. Ele deve listar só páginas que existem, respondem com código 200 e que você quer no Google. URLs com erro 404 ou redirecionamento no sitemap desperdiçam a atenção do robô.

## 2. Indexação: as páginas podem aparecer na busca?

- Procure por meta robots "noindex" em páginas importantes. É comum sobrar de quando o site estava em construção.
- Cada página deve ter uma tag canonical apontando para ela mesma (ou para a versão principal, se houver cópias).
- Confira no Google Search Console, em "Páginas", quais URLs não foram indexadas e o motivo.

## 3. Status das páginas e redirecionamentos

Páginas com erro 404 ou 500 e cadeias de redirecionamento (A vai para B, que vai para C) atrapalham o robô e o visitante. Use redirecionamento 301 para mudanças definitivas e corrija os links internos para apontarem direto para o endereço final.

## 4. Títulos, descrições e headings

O título (tag title) ainda é um dos sinais mais fortes de relevância. Cada página precisa de um título único, com a palavra-chave principal no começo e até uns 60 caracteres.

- Meta description única, de 120 a 155 caracteres, que convide ao clique.
- Um único H1 por página, descrevendo o assunto.
- Subtítulos em ordem (H2, depois H3), sem pular níveis.
- Texto alternativo (alt) nas imagens.

## 5. Links internos e quebrados

Links internos mostram ao Google quais páginas são importantes. Páginas sem nenhum link apontando para elas (páginas órfãs) quase nunca rankeiam. Links quebrados, internos ou externos, passam a impressão de site abandonado.

## 6. Velocidade e Core Web Vitals

Um site lento perde visitantes antes de perder posições. Verifique o peso do HTML, se o servidor usa compressão (gzip ou brotli), se as imagens usam lazy loading e os números do PageSpeed Insights para celular.

## 7. Celular, HTTPS e segurança

- A página precisa da meta viewport e de layout responsivo, porque o Google avalia a versão de celular.
- Todo o site deve abrir em HTTPS, sem imagens ou scripts carregados por http (conteúdo misto).
- O cabeçalho HSTS reforça que o site só deve ser aberto com segurança.

## 8. Dados estruturados

Dados estruturados (JSON-LD do schema.org) ajudam o Google a entender quem você é: empresa, produto, artigo, perguntas frequentes. A home deve ter pelo menos Organization e WebSite. Um JSON-LD com erro de sintaxe é ignorado por inteiro.

## Como priorizar o que corrigir

Não tente corrigir tudo de uma vez. Primeiro o que impede a indexação (robots, noindex, erros 5xx), depois o que afeta muitas páginas (títulos duplicados, links quebrados), e por último os ajustes finos. A Hedoseo já ordena os problemas assim e mostra quanto cada um custa em visitas e em reais.`,
    faq: [
      {
        q: "Quanto tempo leva uma auditoria de SEO?",
        a: "Manualmente, de algumas horas a alguns dias, dependendo do tamanho do site. Com uma ferramenta como a Hedoseo, as verificações técnicas ficam prontas em cerca de um minuto.",
      },
      {
        q: "Auditoria de SEO grátis funciona?",
        a: `Sim, para encontrar os problemas técnicos mais comuns. A versão grátis da Hedoseo analisa até ${PLANS.free.limits.maxPagesPerAudit} páginas e mostra os erros por prioridade.`,
      },
      {
        q: "Depois da auditoria, quanto tempo para subir no Google?",
        a: "As correções técnicas costumam aparecer no Google em algumas semanas, conforme o robô volta ao site. Subir de posição também depende de conteúdo e concorrência.",
      },
    ],
  },
  {
    slug: "como-analisar-o-seo-de-um-site",
    title: "Como analisar o SEO de um site grátis em 5 passos",
    description:
      "Veja como analisar o SEO de qualquer site sem pagar nada: Search Console, PageSpeed, busca site: e uma auditoria automática em 1 minuto.",
    keyword: "analisar seo do site",
    published: "2026-12-01",
    updated: "2026-12-01",
    body: `Dá para ter uma boa ideia da saúde de SEO de um site, seu ou de um concorrente, sem gastar nada. Estes cinco passos levam menos de meia hora.

## 1. Veja o que o Google já conhece do site

Pesquise no Google por site:seudominio.com.br. O número de resultados é uma estimativa de quantas páginas estão indexadas. Se aparecer bem menos do que o site tem, há um problema de rastreamento ou indexação. Repita no Bing, que às vezes mostra outra realidade.

## 2. Rode uma auditoria técnica automática

Cole o endereço na [auditoria de SEO grátis da Hedoseo](/auditoria). Em cerca de um minuto ela percorre as páginas e verifica mais de 40 pontos: robots.txt, sitemap, noindex, canonical, títulos, descrições, H1, links quebrados, redirecionamentos, HTTPS, celular, velocidade e dados estruturados. Cada problema vem com o motivo e a prioridade.

## 3. Meça a velocidade no celular

Abra o PageSpeed Insights do Google e teste a home e uma página interna. Olhe principalmente os Core Web Vitals: LCP (tempo até o conteúdo principal aparecer), INP (resposta ao toque) e CLS (quanto a página "pula" enquanto carrega).

## 4. Confira o Google Search Console e o Bing Webmaster Tools

Se o site é seu, essas duas ferramentas gratuitas mostram dados que nenhuma outra tem: por quais buscas você aparece, quantos cliques recebe, em que posição está e quais páginas ficaram fora do índice. Cadastre o site nas duas e envie o sitemap.

## 5. Olhe a página como o visitante vê

- O título que aparece na aba e no Google descreve bem a página?
- Fica claro, no primeiro olhar, o que o site oferece e para quem?
- Existe texto suficiente para o Google entender o assunto, ou só imagens?
- As páginas importantes estão a poucos cliques da home?

## O que fazer com o resultado

Anote os problemas, corrija primeiro o que impede a indexação e depois o que afeta mais páginas. Volte a analisar depois de cada mudança grande. Nos planos pagos da Hedoseo (a partir do Starter), o site é reauditado toda semana e você recebe um e-mail quando algo piora, e cada problema vem com a correção pronta para colar.`,
    faq: [
      {
        q: "Posso analisar o SEO do site de um concorrente?",
        a: "Sim. A busca site:, o PageSpeed e a auditoria da Hedoseo funcionam com qualquer site público. Só o Search Console e o Bing Webmaster exigem que o site seja seu.",
      },
      {
        q: "Qual a melhor ferramenta grátis para analisar SEO?",
        a: "Para dados de busca, o Google Search Console. Para encontrar erros técnicos rapidamente, uma auditoria automática como a da Hedoseo. As duas se completam.",
      },
    ],
  },
  {
    slug: "ferramentas-de-seo",
    title: "Ferramentas de SEO: as melhores grátis e pagas em 2026",
    seoTitle: "Ferramentas de SEO grátis e pagas em 2026",
    description:
      "Conheça as ferramentas de SEO que valem a pena: Search Console, Bing Webmaster, PageSpeed, auditoria técnica, pesquisa de palavras-chave e backlinks.",
    keyword: "ferramenta de seo",
    published: "2026-12-01",
    updated: "2026-12-01",
    body: `Não existe uma ferramenta de SEO que faça tudo. O que funciona é combinar algumas, cada uma para um trabalho. Abaixo estão os tipos que importam e quando usar cada um.

## Ferramentas oficiais e gratuitas

- **Google Search Console**: mostra por quais buscas o site aparece, cliques, posição média e problemas de indexação. Obrigatória.
- **Bing Webmaster Tools**: o mesmo para o Bing, que também alimenta outras buscas e assistentes. Dá para importar o site direto do Search Console em poucos cliques.
- **PageSpeed Insights**: mede velocidade e Core Web Vitals no celular e no computador.

## Auditoria técnica de SEO

Uma ferramenta de auditoria percorre o site como o robô do Google e lista erros: páginas fora do índice, títulos duplicados, links quebrados, redirecionamentos em cadeia, falta de HTTPS, dados estruturados com erro.

A [Hedoseo](/auditoria) faz essa auditoria em português, em cerca de um minuto, e vai além da lista de erros: mostra quanto cada problema custa em reais e entrega a correção pronta (código ou texto) para você colar no site ou mandar para o seu desenvolvedor. O plano grátis analisa até 25 páginas.

## Pesquisa de palavras-chave

Servem para descobrir o que as pessoas pesquisam e quanto. O Planejador de palavras-chave do Google Ads é gratuito (com conta de anúncios). Ferramentas pagas internacionais trazem estimativas de volume e dificuldade mais detalhadas. Uma dica grátis: as sugestões do próprio Google e a seção "As pessoas também perguntam" já mostram muitas ideias.

## Backlinks e concorrentes

Ferramentas de backlinks mostram quais sites linkam para você e para os concorrentes. São úteis para estratégia de conteúdo e parcerias, mas costumam ser as mais caras. Para quem está começando, corrigir a parte técnica e publicar bom conteúdo traz retorno antes.

## Como escolher

- Comece pelas gratuitas oficiais: Search Console e Bing Webmaster.
- Use uma auditoria técnica para encontrar e corrigir os erros do site.
- Só invista em ferramentas caras de palavras-chave e backlinks quando a base estiver em ordem.

Se você quer uma ferramenta de SEO em português, com preço em reais e pagamento por Pix ou cartão, [veja os planos da Hedoseo](/precos).`,
    faq: [
      {
        q: "Qual a melhor ferramenta de SEO grátis?",
        a: "O Google Search Console, porque mostra dados reais de busca do seu site. Para encontrar erros técnicos, a auditoria grátis da Hedoseo complementa bem.",
      },
      {
        q: "Vale a pena pagar por uma ferramenta de SEO?",
        a: "Vale quando você tem um site que gera negócio e precisa acompanhar ele com frequência. Uma assinatura que reaudita o site sozinha e avisa quando algo quebra economiza horas de verificação manual.",
      },
    ],
  },
  {
    slug: "checklist-seo-tecnico",
    title: "Checklist de SEO técnico: 25 itens para revisar no seu site",
    seoTitle: "Checklist de SEO técnico: 25 itens",
    description:
      "Checklist completo de SEO técnico para 2026: robots.txt, sitemap, canonical, títulos, links, redirecionamentos, HTTPS, celular e velocidade.",
    keyword: "checklist seo técnico",
    published: "2026-12-01",
    updated: "2026-12-01",
    body: `Use esta lista para revisar o seu site. Cada item é algo que o Google ou o Bing usam para decidir se, e como, mostram as suas páginas. Se não quiser marcar um por um, a [auditoria grátis da Hedoseo](/auditoria) confere todos eles automaticamente.

## Rastreamento

- O robots.txt existe e responde sem erro.
- O robots.txt não bloqueia o site inteiro nem páginas importantes.
- O robots.txt informa o endereço do sitemap.
- O sitemap.xml existe e lista só URLs válidas (código 200, sem redirecionamento).
- O sitemap não inclui páginas marcadas como noindex.

## Indexação

- Páginas importantes não têm meta robots noindex.
- Cada página tem uma única tag canonical.
- A canonical aponta para a própria página ou para a versão principal, no mesmo domínio.
- A canonical não aponta para uma página com erro.

## Status e redirecionamentos

- Nenhuma página linkada retorna erro 404 ou 500.
- Não existem cadeias de redirecionamento.
- Mudanças definitivas usam 301, não 302.
- Links internos apontam direto para o endereço final.

## Conteúdo da página

- Toda página tem um título único, com a palavra-chave no começo.
- Toda página tem meta description única, de 120 a 155 caracteres.
- Toda página tem um único H1.
- Os subtítulos seguem a ordem (H2, H3) sem pular níveis.
- As imagens têm texto alternativo (alt).

## Links

- Não há links internos ou externos quebrados.
- Toda página importante recebe pelo menos um link interno.
- Links internos não usam nofollow.

## Celular, segurança e velocidade

- A meta viewport está presente e o layout é responsivo.
- O html declara o idioma (lang="pt-BR").
- O site inteiro usa HTTPS, sem conteúdo misto, e envia o cabeçalho HSTS.
- O HTML não passa de 300 KB, usa compressão (gzip ou brotli) e as imagens usam lazy loading.

## Dados estruturados

Por fim, confira se a home tem os dados estruturados Organization e WebSite e se nenhum JSON-LD tem erro de sintaxe. Páginas de produto, artigo e perguntas frequentes também se beneficiam dos tipos certos do schema.org.

## Depois do checklist

Corrija primeiro o que bloqueia a indexação, depois o que afeta muitas páginas. Envie o sitemap no Google Search Console e no Bing Webmaster Tools e peça a reindexação das páginas principais. Repita a revisão todo mês, ou deixe a Hedoseo fazer isso toda semana por você.`,
    faq: [
      {
        q: "Com que frequência devo revisar o SEO técnico?",
        a: "Pelo menos uma vez por mês, e sempre depois de mudanças no layout, na plataforma ou no domínio.",
      },
      {
        q: "SEO técnico é suficiente para aparecer no Google?",
        a: "Ele é a base: sem ele, bom conteúdo pode nem ser indexado. Mas para subir de posição você também precisa de conteúdo útil e de outros sites citando o seu.",
      },
    ],
  },
  {
    slug: "site-nao-aparece-no-google",
    title: "Meu site não aparece no Google: 9 motivos e como resolver",
    seoTitle: "Site não aparece no Google: 9 motivos e solução",
    description:
      "Seu site não aparece no Google? Veja os 9 motivos mais comuns, do noindex esquecido ao site novo demais, e como resolver cada um hoje.",
    keyword: "site não aparece no google",
    published: "2026-12-02",
    updated: "2026-12-02",
    body: `Antes de tudo, descubra se o problema é "não aparece de jeito nenhum" ou "aparece, mas lá embaixo". São problemas diferentes, com soluções diferentes.

Digite no Google: site:seudominio.com.br (sem espaço depois dos dois-pontos). Se não aparecer nenhum resultado, o Google ainda não indexou o site, e os motivos 1 a 6 abaixo são os suspeitos. Se aparecerem páginas, o site está indexado e o problema é de posição: pule para os motivos 7 a 9.

## 1. O site é novo e o Google ainda não chegou nele

Um domínio recém-publicado pode levar de alguns dias a algumas semanas para ser descoberto. Você não precisa esperar parado:

- Cadastre o site no Google Search Console (é grátis) e confirme que você é o dono.
- Envie o sitemap em "Sitemaps", informando o endereço, normalmente seudominio.com.br/sitemap.xml.
- Use a "Inspeção de URL" na página inicial e clique em "Solicitar indexação".

Faça o mesmo no Bing Webmaster Tools. Ele alimenta o Bing, o DuckDuckGo e parte das buscas feitas dentro do ChatGPT.

## 2. Uma tag noindex esquecida

É o erro mais comum depois de lançar um site. Durante a construção, o WordPress e outras plataformas marcam o site para não aparecer nas buscas, e ninguém desmarca depois.

No WordPress, vá em Configurações > Leitura e confira se "Evitar que mecanismos de busca indexem este site" está desmarcado. Em qualquer plataforma, abra o código da página (Ctrl+U) e procure por noindex. Se encontrar, remova nas páginas que devem aparecer.

## 3. O robots.txt bloqueia o Google

Abra seudominio.com.br/robots.txt. Se houver a linha "Disallow: /" logo abaixo de "User-agent: *", o site inteiro está fechado para os robôs. Apague essa linha e mantenha bloqueadas só as áreas privadas, como o painel e o carrinho.

## 4. As páginas respondem com erro

O Google não indexa página que responde 404 (não encontrada) ou 500 (erro no servidor). Também desconfia de site que demora demais para responder ou que cai com frequência. No Search Console, o relatório "Páginas" mostra quantas URLs estão fora do índice e o motivo de cada uma.

## 5. A canonical aponta para outro endereço

A tag canonical diz ao Google qual é a versão oficial de uma página. Quando ela aponta para outro endereço, por exemplo a home em todas as páginas, o Google obedece e deixa a página de fora. Cada página deve ter a canonical apontando para ela mesma.

## 6. O conteúdo só aparece depois do JavaScript

Sites montados inteiramente no navegador (alguns construtores de site e aplicativos em React sem renderização no servidor) entregam ao robô uma página quase vazia. O Google até processa JavaScript, mas com atraso e nem sempre por completo. Os robôs das IAs, em geral, nem tentam. O texto principal precisa estar no HTML que o servidor envia.

## 7. Nenhuma página fala do que as pessoas procuram

Se o site tem só uma página inicial com "Bem-vindo" e uma lista de serviços, ele não tem como aparecer para "dentista que atende aos sábados em Curitiba". Cada serviço ou produto importante precisa de uma página própria, com título e texto que usem as palavras que o cliente digita.

## 8. Título e descrição genéricos

O título (tag title) é o principal texto do resultado no Google. "Home" ou "Página inicial" não dizem nada. Escreva algo como "Clínica odontológica em Curitiba | Nome da Clínica". O guia de [title e meta description](/guia/title-e-meta-description) mostra como fazer.

## 9. Ninguém cita o seu site

Em buscas disputadas, o Google prefere sites que outros sites mencionam. Para negócios locais, o primeiro passo é o Perfil da Empresa no Google (o antigo Google Meu Negócio), com endereço, horário e fotos. Depois vêm diretórios do seu setor, parceiros e imprensa local.

## Como descobrir qual é o seu caso em um minuto

Verificar tudo isso à mão leva tempo. A [auditoria grátis da Hedoseo](/auditoria) testa noindex, robots.txt, canonical, erros de página, títulos, conteúdo que depende de JavaScript e mais de 200 outros pontos, e mostra o que corrigir primeiro.`,
    faq: [
      {
        q: "Quanto tempo o Google leva para mostrar um site novo?",
        a: "De alguns dias a algumas semanas. Cadastrar o site no Google Search Console e enviar o sitemap costuma acelerar a descoberta.",
      },
      {
        q: "Preciso pagar para aparecer no Google?",
        a: "Não. Os resultados orgânicos são gratuitos. Pagar (Google Ads) coloca você nos anúncios, que ficam separados dos resultados normais.",
      },
      {
        q: "Meu site aparece no site: mas não quando busco o meu serviço. Por quê?",
        a: "O site está indexado, mas não é considerado a melhor resposta para aquela busca. Normalmente falta uma página dedicada ao serviço, com título e texto que usem as palavras do cliente.",
      },
    ],
  },
  {
    slug: "como-aparecer-no-google",
    title: "Como aparecer no Google: guia para pequenas empresas",
    seoTitle: "Como aparecer no Google: guia para empresas",
    description:
      "Passo a passo para colocar sua empresa no Google: Search Console, Perfil da Empresa, páginas por serviço, títulos certos e o que evitar.",
    keyword: "como aparecer no google",
    published: "2026-12-02",
    updated: "2026-12-02",
    body: `Aparecer no Google tem duas partes. Primeiro o Google precisa saber que o seu site existe e conseguir ler as páginas. Depois ele precisa achar que a sua página é uma boa resposta para o que a pessoa digitou. Este guia segue essa ordem.

## Passo 1: deixe o Google entrar

- Crie uma conta no Google Search Console e adicione o seu domínio. A forma mais completa é a verificação por DNS, feita no painel onde você comprou o domínio.
- Envie o sitemap (geralmente seudominio.com.br/sitemap.xml) no menu "Sitemaps".
- Confira se o site não tem noindex nem um robots.txt bloqueando tudo. O guia [meu site não aparece no Google](/guia/site-nao-aparece-no-google) mostra como checar cada um.

## Passo 2: cadastre o Perfil da Empresa no Google

Se você atende clientes numa cidade ou região, este é o passo que mais traz resultado rápido. O Perfil da Empresa (antigo Google Meu Negócio) é o que aparece no mapa e no quadro da direita quando alguém busca o nome da empresa ou "serviço perto de mim".

- Use o nome real da empresa, sem palavras-chave enfiadas no meio.
- Escolha a categoria principal com cuidado; ela pesa muito.
- Preencha horário, telefone, site e fotos de verdade.
- Peça avaliações aos clientes e responda todas, inclusive as negativas.

## Passo 3: uma página para cada coisa que você vende

O Google mostra páginas, não sites. Se você faz instalação de ar-condicionado, manutenção e higienização, crie uma página para cada serviço. Cada uma com:

- Título com o serviço e a cidade, por exemplo "Instalação de ar-condicionado em Campinas".
- Texto que responde às dúvidas de quem vai contratar: preço aproximado, prazo, o que está incluso, área atendida.
- Fotos de trabalhos reais, com texto alternativo (alt) descrevendo a imagem.
- Um jeito claro de pedir orçamento: botão de WhatsApp, telefone ou formulário.

## Passo 4: escreva o que o cliente digita

Antes de escrever, pense nas palavras que o cliente usa, não nas que você usa. O cliente busca "conserto de geladeira", não "assistência técnica em refrigeração doméstica". As sugestões que aparecem enquanto você digita no Google e a seção "As pessoas também perguntam" são boas fontes de ideias.

## Passo 5: título e descrição de cada página

O título e a meta description são o "anúncio" grátis da sua página no resultado. Título com até uns 60 caracteres e a palavra principal no começo; descrição de 120 a 155 caracteres dizendo por que clicar. Veja exemplos no guia de [title e meta description](/guia/title-e-meta-description).

## Passo 6: site rápido e bom no celular

A maioria das buscas no Brasil é feita no celular, e o Google avalia a versão de celular do site. Imagens pesadas e muitos plugins são os vilões mais comuns. O guia de [site lento](/guia/site-lento-core-web-vitals) explica como medir e o que atacar primeiro.

## Passo 7: seja citado

Links de outros sites para o seu continuam sendo um sinal forte. Para empresa pequena, os mais fáceis de conseguir são: fornecedores e parceiros, associações do setor, diretórios locais sérios e matérias em portais da sua cidade.

## O que evitar

- Comprar pacotes de links baratos. Na melhor hipótese não fazem nada; na pior, o site é punido.
- Copiar texto de concorrentes ou de fabricantes. O Google prefere a fonte original.
- Repetir a mesma palavra-chave dezenas de vezes no texto.
- Criar dezenas de páginas quase iguais trocando só o nome da cidade.

## Quanto tempo leva

Ajustes técnicos e o Perfil da Empresa podem dar resultado em semanas. Subir para a primeira página numa busca disputada costuma levar meses de conteúdo e citações. Para saber por onde começar no seu caso, rode a [auditoria grátis da Hedoseo](/auditoria): ela mostra os erros por prioridade e quanto cada um custa em visitas.`,
    faq: [
      {
        q: "É possível aparecer no Google sem site?",
        a: "Sim, com o Perfil da Empresa no Google, que aparece no mapa e na busca pelo nome. Mas um site com uma página por serviço amplia muito as buscas em que você aparece.",
      },
      {
        q: "Google Ads ajuda a aparecer na busca orgânica?",
        a: "Não. Os anúncios aparecem enquanto você paga e não mudam a posição nos resultados orgânicos.",
      },
      {
        q: "Preciso de blog para aparecer no Google?",
        a: "Não é obrigatório. Para muitas empresas locais, páginas bem feitas para cada serviço e o Perfil da Empresa trazem mais resultado do que um blog.",
      },
    ],
  },
  {
    slug: "title-e-meta-description",
    title: "Title e meta description: como escrever para ganhar cliques",
    seoTitle: "Title e meta description: como escrever",
    description:
      "Tamanho certo, onde colocar a palavra-chave e exemplos de title e meta description que fazem a pessoa clicar no seu resultado no Google.",
    keyword: "meta description",
    published: "2026-12-02",
    updated: "2026-12-02",
    body: `O title e a meta description formam o resultado da sua página no Google: o título azul e o texto cinza embaixo dele. O title influencia a posição. A meta description não influencia a posição, mas decide se a pessoa clica em você ou no concorrente.

## O que é o title

É o texto dentro da tag title, no código da página. Ele aparece no resultado do Google e na aba do navegador. Não confunda com o título visível no topo da página (o H1): os dois podem ser diferentes.

## Como escrever um bom title

- Até uns 60 caracteres. Acima disso, o Google corta com reticências.
- Palavra-chave principal no começo, do jeito que o cliente digita.
- Um diferencial: cidade, preço, prazo, "grátis", ano.
- Nome da marca no fim, separado por uma barra vertical ou travessão.
- Um title diferente para cada página. Títulos repetidos confundem o Google sobre qual página mostrar.

Exemplos:

- Fraco: "Home". Melhor: "Pet shop em Belo Horizonte com banho e tosa | Bicho Feliz".
- Fraco: "Produtos". Melhor: "Ração para gatos castrados: entrega em 24h | Bicho Feliz".
- Fraco: "Serviços - Empresa". Melhor: "Contabilidade para MEI a partir de R$ 99/mês | Conta Certa".

## O que é a meta description

É um resumo de até umas duas linhas, na tag meta name="description". O Google usa esse texto no resultado quando ele combina com a busca; quando não combina, monta um trecho com frases da própria página. Por isso vale escrever uma descrição que responda à busca principal.

## Como escrever uma boa meta description

- De 120 a 155 caracteres.
- Diga o que a pessoa encontra ao clicar e por que a sua página é melhor.
- Inclua a palavra-chave: o Google destaca em negrito os termos buscados.
- Termine com um convite: "Peça orçamento", "Veja os preços", "Teste grátis".
- Uma descrição para cada página. Descrições repetidas são quase sempre ignoradas.

Exemplo para a página de contabilidade acima: "Abra e mantenha seu MEI sem dor de cabeça: emissão de DAS, declaração anual e suporte no WhatsApp. Planos a partir de R$ 99/mês. Fale com a gente."

## Como mudar no seu site

- WordPress: plugins como Yoast SEO e Rank Math adicionam campos de "Título SEO" e "Meta descrição" no fim de cada página.
- Wix, Shopify e Nuvemshop: procure por "SEO" ou "Configurações de SEO" na edição de cada página ou produto.
- Site próprio: edite as tags title e meta name="description" dentro do head de cada página.

## Erros comuns

- O mesmo title em todas as páginas, geralmente só o nome da empresa.
- Title gerado automaticamente com o nome do arquivo ou "Página 1".
- Meta description vazia nas páginas de produto.
- Repetir a palavra-chave três vezes no mesmo title.

## Como achar todas as páginas com problema

Num site com dezenas de páginas, checar uma por uma é inviável. A [auditoria grátis da Hedoseo](/auditoria) lista as páginas sem title, com title longo, curto ou repetido, e as meta descriptions ausentes ou duplicadas. A partir do plano Starter, ela entrega o title e a descrição reescritos para colar.`,
    faq: [
      {
        q: "Meta description ajuda a subir no Google?",
        a: "Não diretamente. Ela não é fator de posição, mas aumenta os cliques no resultado, e mais cliques significam mais visitas na mesma posição.",
      },
      {
        q: "Por que o Google mostra outro texto no lugar da minha descrição?",
        a: "O Google troca a descrição quando acha que outro trecho da página responde melhor à busca. Descrições específicas e com a palavra-chave são trocadas com menos frequência.",
      },
      {
        q: "Qual o tamanho ideal do title?",
        a: "Até uns 60 caracteres. O limite real é a largura em pixels, então letras largas como M e W ocupam mais espaço.",
      },
    ],
  },
  {
    slug: "site-lento-core-web-vitals",
    title: "Site lento: como medir e melhorar os Core Web Vitals",
    seoTitle: "Site lento? Como melhorar os Core Web Vitals",
    description:
      "Entenda LCP, INP e CLS, veja como medir a velocidade do seu site e as correções que mais aceleram páginas em WordPress e lojas virtuais.",
    keyword: "core web vitals",
    published: "2026-12-02",
    updated: "2026-12-02",
    body: `Site lento perde cliente antes de perder posição no Google. Quem abre uma página no celular e espera muito volta para o resultado e clica no concorrente. O Google mede essa experiência com três números, os Core Web Vitals.

## Os três números

- **LCP (Largest Contentful Paint)**: quanto tempo o maior elemento da tela, normalmente a imagem de destaque ou o título, leva para aparecer. Bom: até 2,5 segundos.
- **INP (Interaction to Next Paint)**: quanto tempo a página demora para reagir quando a pessoa toca num botão ou menu. Bom: até 200 milissegundos. Substituiu o antigo FID em 2024.
- **CLS (Cumulative Layout Shift)**: quanto a página "pula" enquanto carrega, como quando você vai tocar num link e um anúncio empurra tudo para baixo. Bom: até 0,1.

O Google considera os dados de visitantes reais, no celular e no computador, e olha o valor que 75% das visitas atingem.

## Como medir

- PageSpeed Insights (pagespeed.web.dev): cole o endereço e veja os dados reais (quando o site tem visitas suficientes) e um teste de laboratório com sugestões.
- Google Search Console, relatório "Core Web Vitals": mostra quais grupos de páginas estão ruins.
- Teste sempre a versão de celular primeiro. É ela que o Google avalia.

## O que mais deixa um site lento

- Imagens enormes. Uma foto de 4 MB tirada do celular, exibida num espaço de 800 pixels.
- Excesso de plugins e scripts de terceiros: chat, pixel de anúncios, mapas, widgets de redes sociais.
- Hospedagem fraca, que demora para responder antes mesmo de enviar a página.
- Fontes carregadas de vários lugares, em vários pesos.
- Temas "multiuso" que carregam código de recursos que você nem usa.

As correções abaixo estão em ordem de impacto: comece pela primeira.

## 1. Imagens

- Converta para WebP ou AVIF e reduza para o tamanho em que aparecem na tela.
- Use carregamento tardio (loading="lazy") nas imagens abaixo da dobra, mas nunca na imagem principal do topo: ela deve carregar primeiro.
- Informe largura e altura de cada imagem. Isso evita os pulos que pioram o CLS.

## 2. Cache e compressão

Ative cache de página e compressão gzip ou brotli no servidor. No WordPress, um plugin de cache resolve boa parte. Uma CDN, como a Cloudflare no plano grátis, entrega os arquivos de um servidor mais perto do visitante.

## 3. Scripts de terceiros

Liste tudo o que carrega na página e pergunte se ainda é usado. Chat que ninguém atende, dois pixels de anúncio fazendo a mesma coisa e o widget do Instagram no rodapé costumam sair sem fazer falta. O que fica pode carregar depois da página (atributo defer ou async).

## 4. Hospedagem

Se o servidor demora mais de 600 milissegundos para começar a responder (o TTFB), nenhuma otimização no navegador compensa. Hospedagem compartilhada muito barata é a causa mais comum.

## 5. Interação travada (INP ruim)

Normalmente é JavaScript demais rodando de uma vez: sliders, popups, scripts de rastreamento. Remova o que não precisa e adie o resto.

## Velocidade não é só nota

Uma nota 100 no PageSpeed não garante primeira página, e uma nota 60 não impede. A velocidade conta como desempate entre páginas parecidas e, principalmente, segura o visitante que já chegou. Corrija o que está na faixa "ruim" antes de perseguir pontos.

A [auditoria grátis da Hedoseo](/auditoria) aponta páginas pesadas, imagens sem largura e altura, falta de compressão e de cache, e scripts que travam o carregamento.`,
    faq: [
      {
        q: "Core Web Vitals influenciam a posição no Google?",
        a: "Sim, como parte dos sinais de experiência da página, mas com peso menor que o conteúdo. Funcionam como desempate entre páginas igualmente relevantes.",
      },
      {
        q: "Por que o PageSpeed dá notas diferentes a cada teste?",
        a: "O teste de laboratório varia com a rede e o servidor no momento. Os dados reais de visitantes, quando disponíveis, são mais estáveis e são eles que o Google usa.",
      },
      {
        q: "Qual o tempo de carregamento ideal?",
        a: "O conteúdo principal deve aparecer em até 2,5 segundos no celular (LCP). Abaixo disso a maioria dos visitantes não percebe lentidão.",
      },
    ],
  },
  {
    slug: "como-aparecer-no-chatgpt",
    title: "Como aparecer no ChatGPT, Gemini e Perplexity (GEO)",
    seoTitle: "Como aparecer no ChatGPT e nas IAs (GEO)",
    description:
      "O que é GEO, como as IAs escolhem quais sites citar e o que fazer no seu site para ser lido e recomendado pelo ChatGPT, Gemini e Perplexity.",
    keyword: "como aparecer no chatgpt",
    published: "2026-12-02",
    updated: "2026-12-04",
    body: `Cada vez mais gente pergunta ao ChatGPT, ao Gemini ou ao Perplexity em vez de buscar no Google. E o próprio Google mostra respostas geradas por IA acima dos resultados. GEO (Generative Engine Optimization) é o nome dado ao trabalho de fazer o seu site ser lido e citado nessas respostas.

Vale ser honesto logo no começo: ninguém controla o que uma IA responde, e quem promete "colocar sua empresa no ChatGPT" está vendendo o que não pode entregar. O que dá para fazer é remover os bloqueios e deixar o seu conteúdo fácil de ler, entender e citar.

## Como as IAs encontram sites

Quando você faz uma pergunta que exige informação atual, o assistente pode buscar na web, ler algumas páginas e resumir. Cada empresa usa robôs e fontes próprias, e nem todas dizem em detalhe como escolhem as páginas. Um ponto que o Google confirma: os recursos de IA da Busca (como as Visões Gerais de IA) se baseiam nos mesmos sistemas de ranking e no índice da Busca. Ou seja: SEO bem feito continua sendo a base.

## 1. Separe robôs de busca de robôs de treino

Cada empresa usa robôs diferentes para fins diferentes. Bloquear o robô errado muda o resultado: bloquear um robô de treino não tira o seu site das respostas com busca, e bloquear um robô de busca pode tirar.

- OpenAI: o OAI-SearchBot é de busca (mostra sites nos resultados do ChatGPT). O ChatGPT-User acessa páginas a pedido de uma pessoa, e a OpenAI avisa que o robots.txt pode não valer para ele. O GPTBot é de treino.
- Anthropic: o Claude-SearchBot melhora os resultados de busca do Claude e o Claude-User busca páginas quando alguém pergunta algo. O ClaudeBot é de treino.
- Google: quem alimenta a Busca e as Visões Gerais de IA é o Googlebot, o mesmo da Busca comum. O Google-Extended não é um robô: é um controle no robots.txt sobre o uso do conteúdo para treino e para embasar respostas do Gemini, e não decide se o site aparece na Busca.
- Perplexity: o PerplexityBot é de busca (mostra sites nos resultados) e não é usado para treinar modelos. O Perplexity-User acessa páginas a pedido de uma pessoa e, segundo a empresa, em geral ignora o robots.txt.

Em resumo: para ser encontrado nas respostas com busca, não bloqueie os robôs de busca e os de acesso a pedido. Bloquear os de treino (GPTBot, ClaudeBot, Google-Extended) é uma escolha sua, que não tira o site dessas respostas.

Muitos plugins de segurança e serviços como a Cloudflare oferecem "bloquear robôs de IA" com um clique. Antes de ligar, confira quais robôs a opção bloqueia.

## 2. Cadastre o site nos buscadores

Cadastre o site no Google Search Console e no Bing Webmaster Tools e envie o sitemap. Estar indexado é o primeiro passo para qualquer resposta com busca. O Bing é opcional, mas é rápido e muita gente esquece.

## 3. Conteúdo no HTML, não só no JavaScript

Nem todo robô de IA executa JavaScript. Se o texto da página só aparece depois que o navegador monta a tela, para eles a página está vazia. Teste abrindo o código-fonte (Ctrl+U): o texto principal precisa estar lá.

## 4. Responda perguntas de forma direta

As IAs citam trechos que respondem a uma pergunta de forma clara e completa. Na prática:

- Comece cada seção com a resposta e depois explique.
- Use subtítulos em forma de pergunta, do jeito que as pessoas perguntam.
- Traga números concretos: preço, prazo, tamanho, área atendida.
- Mantenha datas e preços atualizados. Conteúdo velho é descartado.

## 5. Dados estruturados (Schema JSON-LD)

O JSON-LD do schema.org descreve em código quem é a empresa, o que vende, onde fica e quanto custa. Ele ajuda o Google e as IAs a entender a página sem ambiguidade. O mínimo: Organization (ou LocalBusiness) na home, e Product, Service ou Article nas páginas internas.

## 6. Arquivo llms.txt (opcional)

O llms.txt é uma proposta de arquivo na raiz do site, em texto simples, que resume o que a empresa faz e lista as páginas mais importantes. Não é um padrão adotado: o Google diz que a Busca não usa esse tipo de arquivo, e não encontramos confirmação das outras empresas de que o usem para buscar ou citar sites. Pode criar se quiser, mas não deixe de fazer o resto por causa dele.

## 7. Seja citado em outros lugares

As IAs dão peso ao que várias fontes confiáveis dizem sobre você: avaliações no Google, matérias, listas de "melhores do setor", fóruns e o Reclame Aqui. Uma empresa que só fala de si no próprio site tem menos chance de ser recomendada.

## Como saber se o seu site está pronto

A [auditoria grátis da Hedoseo](/auditoria) tem um bloco de GEO que verifica se o robots.txt libera os robôs de busca das IAs, o Schema JSON-LD e, como itens opcionais, o llms.txt e o bloqueio de robôs de treino, além de apontar páginas cujo conteúdo depende de JavaScript.`,
    faq: [
      {
        q: "Dá para pagar para aparecer no ChatGPT?",
        a: "Não existe um programa oficial para isso hoje. O caminho é ser encontrado na busca, ter conteúdo claro e ser citado por outras fontes.",
      },
      {
        q: "GEO substitui o SEO?",
        a: "Não. Os recursos de IA do Google se baseiam na Busca, e o site precisa estar indexado para aparecer. Um site sem SEO básico dificilmente aparece nas respostas.",
      },
      {
        q: "Bloquear o GPTBot protege o meu conteúdo?",
        a: "Pede à OpenAI que não use as páginas no treinamento de modelos. Não tira o site do ChatGPT com busca: isso depende do OAI-SearchBot. É uma escolha de negócio, e se ela afeta o quanto o modelo conhece a sua marca, ninguém consegue medir.",
      },
    ],
  },
];

export function getGuia(slug: string): Guia | undefined {
  return GUIAS.find((g) => g.slug === slug);
}

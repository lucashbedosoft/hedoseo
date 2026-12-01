/**
 * Guias de SEO em português. Cada um mira uma busca que quem precisa do Hedoseo faz no Google/Bing.
 * Formato do corpo: parágrafos separados por linha em branco, "## " para subtítulo e "- " para lista.
 */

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
        a: "Sim, para encontrar os problemas técnicos mais comuns. A versão grátis da Hedoseo analisa até 25 páginas e mostra os erros por prioridade.",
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

Anote os problemas, corrija primeiro o que impede a indexação e depois o que afeta mais páginas. Volte a analisar depois de cada mudança grande. Com uma conta na Hedoseo, o site é reauditado toda semana e você recebe um e-mail quando algo piora. No plano Pro, cada problema vem com a correção pronta para colar.`,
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
];

export function getGuia(slug: string): Guia | undefined {
  return GUIAS.find((g) => g.slug === slug);
}

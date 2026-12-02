/**
 * Ampliação v2: velocidade real medida pelo Google (PageSpeed Insights).
 * - Core Web Vitals de usuários reais do Chrome (CrUX), quando o site tem tráfego suficiente.
 * - Auditorias do Lighthouse rodado pelo Google (celular), na página inicial.
 * Se a API não responder (sem chave ou fora do ar), estes checks não acusam nada.
 */
import type { PageSpeedMetric, PageSpeedResult } from "../crawler/types";
import type { Category, Severity } from "../report-types";
import { CHECK_EN, CWV_EN } from "./en";
import { v2, type Check, type CheckContext } from "./types";

type Locale = "pt-BR" | "en-US";
const fmtMs = (ms: number, loc: Locale = "pt-BR") => (ms >= 1000 ? `${(ms / 1000).toLocaleString(loc, { maximumFractionDigits: 1 })} s` : `${Math.round(ms)} ms`);
const CAT_PT = { FAST: "bom", AVERAGE: "precisa melhorar", SLOW: "ruim" } as const;
const CAT_EN = { FAST: "good", AVERAGE: "needs improvement", SLOW: "poor" } as const;

/** Texto em inglês de um check (en.ts); o teste i18n-checks garante que existe. */
const enDesc = (id: string, pt: string) => CHECK_EN[id]?.description ?? pt;

/**
 * O PageSpeed é consultado com locale pt_BR, então o displayValue vem em português
 * ("Economia estimada de 420 KiB"). Em inglês, traduz o formato comum e descarta o resto.
 */
function savingsEn(v: string): string | undefined {
  const t = v
    .replace(/^(Economia(\s+estimada)?|Possível economia)\s+de\s+/i, "Est. savings of ")
    .replace(/(\d)\.(\d{3})(?!\d)/g, "$1,$2")
    .replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2");
  return /[ãõçáéíóúâêôà]|\b(de|elementos?|recursos?|encontrad[oa]s?|solicitaç)/i.test(t) ? undefined : t;
}

type FieldKey = keyof NonNullable<PageSpeedResult["field"]>;

function fieldCheck(o: {
  id: string;
  key: FieldKey;
  severity: Severity;
  title: string;
  what: string;
  good: string;
  recommendation: string;
  fmt?: (m: PageSpeedMetric, loc: Locale) => string;
}): Check {
  return v2({
    id: o.id,
    category: "performance",
    severity: o.severity,
    title: o.title,
    description: `${o.what} Bom é ${o.good}.`,
    recommendation: o.recommendation,
    run: ({ crawl }: CheckContext) => {
      const ps = crawl.pageSpeed;
      const m = ps?.field?.[o.key];
      if (!ps || !m || m.category === "FAST" || m.category === null) return { affectedUrls: [] };
      const val = (loc: Locale) => (o.fmt ? o.fmt(m, loc) : fmtMs(m.value, loc));
      const en = CWV_EN[o.id];
      return {
        affectedUrls: [ps.url],
        description: {
          pt: `Usuários reais no Chrome (celular): ${val("pt-BR")}, ${CAT_PT[m.category]}. ${o.what} Bom é ${o.good}.`,
          en: `Real Chrome users (mobile): ${val("en-US")}, ${CAT_EN[m.category]}. ${en?.what ?? ""} Good is ${en?.good ?? ""}.`,
        },
      };
    },
  });
}

type LhRule = {
  id: string;
  audits: string[];
  category: Category;
  severity: Severity;
  title: string;
  description: string;
  recommendation: string;
};

/** Auditorias do Lighthouse que viram problemas do relatório (falha = nota < 0,9). */
export const LIGHTHOUSE_RULES: LhRule[] = [
  { id: "lh-render-blocking", audits: ["render-blocking-resources", "render-blocking-insight"], category: "performance", severity: "warning", title: "Arquivos que atrasam a primeira exibição", description: "CSS e scripts carregados antes do conteúdo seguram a página em branco.", recommendation: "Adie scripts com defer, carregue CSS não essencial depois e embuta só o CSS crítico." },
  { id: "lh-unused-javascript", audits: ["unused-javascript"], category: "performance", severity: "warning", title: "JavaScript baixado e não usado", description: "Boa parte do JavaScript baixado não é usado nesta página.", recommendation: "Remova plugins e bibliotecas que não usa e carregue scripts só nas páginas que precisam." },
  { id: "lh-unused-css", audits: ["unused-css-rules"], category: "performance", severity: "notice", title: "CSS baixado e não usado", description: "A página baixa estilos que não aplica (comum em temas e page builders).", recommendation: "Remova CSS de plugins desativados e use ferramentas de \"remover CSS não usado\"." },
  { id: "lh-unminified", audits: ["unminified-javascript", "unminified-css"], category: "performance", severity: "notice", title: "JavaScript ou CSS sem minificação", description: "Arquivos com espaços e comentários sobrando ficam maiores que o necessário.", recommendation: "Ative a minificação no plugin de cache, no build ou na CDN." },
  { id: "lh-text-compression", audits: ["uses-text-compression"], category: "performance", severity: "warning", title: "Arquivos de texto sem compressão (medido pelo Google)", description: "O Google mediu arquivos de texto (HTML, CSS, JS) sendo enviados sem gzip/brotli.", recommendation: "Ative gzip ou brotli no servidor ou CDN." },
  { id: "lh-cache-ttl", audits: ["uses-long-cache-ttl", "cache-insight"], category: "performance", severity: "notice", title: "Cache curto em arquivos estáticos (medido pelo Google)", description: "Imagens, CSS e JS com cache curto são baixados de novo a cada visita.", recommendation: "Use Cache-Control com max-age de 1 ano em arquivos com nome versionado." },
  { id: "lh-redirects", audits: ["redirects"], category: "performance", severity: "warning", title: "Redirecionamentos atrasando a página inicial", description: "A página inicial passa por redirecionamentos antes de carregar, cada um somando tempo no celular.", recommendation: "Faça os links e anúncios apontarem direto para o endereço final." },
  { id: "lh-total-weight", audits: ["total-byte-weight"], category: "performance", severity: "warning", title: "Página pesada demais para o celular", description: "Somando tudo, a página passa de alguns megabytes: lenta no 4G e cara no plano de dados.", recommendation: "Comprima imagens, remova vídeos de fundo e scripts desnecessários." },
  { id: "lh-bootup-time", audits: ["bootup-time", "mainthread-work-breakdown"], category: "performance", severity: "warning", title: "JavaScript travando o celular", description: "O celular passa segundos processando JavaScript, e a página não responde ao toque nesse tempo (piora o INP).", recommendation: "Reduza scripts de terceiros e adie o que não é necessário no carregamento." },
  { id: "lh-third-party", audits: ["third-party-summary", "third-parties-insight"], category: "performance", severity: "notice", title: "Scripts de terceiros pesando na página", description: "Chats, pixels, mapas e widgets de outras empresas estão atrasando a página.", recommendation: "Carregue widgets só quando o visitante interagir (ex: chat ao clicar no botão)." },
  { id: "lh-font-display", audits: ["font-display", "font-display-insight"], category: "performance", severity: "notice", title: "Texto invisível enquanto a fonte carrega", description: "O texto fica escondido até a fonte personalizada baixar.", recommendation: "Use font-display: swap nas fontes (no Google Fonts, adicione &display=swap)." },
  { id: "lh-legacy-javascript", audits: ["legacy-javascript", "legacy-javascript-insight", "duplicated-javascript", "duplicated-javascript-insight"], category: "performance", severity: "notice", title: "JavaScript antigo ou duplicado", description: "O site envia código de compatibilidade para navegadores antigos ou a mesma biblioteca duas vezes.", recommendation: "Atualize o build para navegadores modernos e remova bibliotecas repetidas." },
  { id: "lh-preconnect", audits: ["uses-rel-preconnect"], category: "performance", severity: "notice", title: "Conexões com outros domínios abertas tarde", description: "A página depende de outros domínios (fontes, CDN) e só se conecta a eles na hora de usar.", recommendation: "Adicione <link rel=\"preconnect\"> para os domínios mais importantes." },
  { id: "lh-layout-shifts", audits: ["layout-shifts", "cls-culprits-insight", "non-composited-animations"], category: "performance", severity: "notice", title: "Elementos que fazem a página pular", description: "Banners, anúncios ou fontes mudam de tamanho depois de aparecer e empurram o conteúdo.", recommendation: "Reserve espaço fixo para banners e imagens e evite inserir conteúdo acima do que já apareceu." },
  { id: "lh-server-response", audits: ["server-response-time", "document-latency-insight"], category: "performance", severity: "warning", title: "Servidor lento (medido pelo Google)", description: "O Google mediu o servidor demorando para entregar a página inicial.", recommendation: "Use cache de página e CDN, e revise a hospedagem." },

  { id: "lh-optimize-images", audits: ["uses-optimized-images", "image-delivery-insight"], category: "images", severity: "warning", title: "Imagens que podem ficar bem mais leves", description: "O Google encontrou imagens que poderiam ser comprimidas sem perda visível.", recommendation: "Comprima as imagens (qualidade 75-80) e use WebP/AVIF." },
  { id: "lh-modern-formats", audits: ["modern-image-formats"], category: "images", severity: "notice", title: "Imagens sem formato moderno (medido pelo Google)", description: "Converter para WebP ou AVIF economizaria peso nesta página.", recommendation: "Converta as imagens para WebP/AVIF ou ative a conversão automática na CDN." },
  { id: "lh-offscreen-images", audits: ["offscreen-images"], category: "images", severity: "notice", title: "Imagens fora da tela carregadas logo de cara", description: "Imagens que o visitante só vê rolando a página são baixadas antes do necessário.", recommendation: "Use loading=\"lazy\" nas imagens abaixo da primeira tela." },
  { id: "lh-responsive-images", audits: ["uses-responsive-images", "image-size-responsive"], category: "images", severity: "notice", title: "Imagens maiores que o espaço onde aparecem", description: "O celular baixa imagens muito maiores do que exibe.", recommendation: "Sirva tamanhos diferentes com srcset/sizes." },
  { id: "lh-animated-gif", audits: ["efficient-animated-content"], category: "images", severity: "notice", title: "GIF animado pesado", description: "GIFs animados são enormes. Em vídeo (MP4/WebM), a mesma animação pesa uma fração.", recommendation: "Troque GIFs animados por <video autoplay muted loop playsinline>." },
  { id: "lh-lcp-image", audits: ["prioritize-lcp-image", "lcp-lazy-loaded", "lcp-discovery-insight"], category: "images", severity: "warning", title: "Imagem principal carregando tarde", description: "A maior imagem da primeira tela (que define o LCP) é descoberta ou baixada tarde.", recommendation: "Tire o lazy dela, use fetchpriority=\"high\" e, se for imagem de fundo via CSS, adicione <link rel=\"preload\">." },
  { id: "lh-image-aspect", audits: ["image-aspect-ratio", "unsized-images"], category: "images", severity: "notice", title: "Imagens distorcidas ou sem tamanho (medido pelo Google)", description: "Imagens exibidas numa proporção diferente da original, ou sem width/height.", recommendation: "Respeite a proporção original e informe width e height." },

  { id: "lh-color-contrast", audits: ["color-contrast"], category: "accessibility", severity: "warning", title: "Texto com pouco contraste", description: "Texto claro sobre fundo claro (ou escuro sobre escuro) é difícil de ler, principalmente no sol e para quem tem baixa visão.", recommendation: "Aumente o contraste para pelo menos 4,5:1 (texto normal). Ferramentas como o WebAIM Contrast Checker ajudam." },
  { id: "lh-aria", audits: ["aria-allowed-attr", "aria-hidden-focus", "aria-required-attr", "aria-required-children", "aria-required-parent", "aria-roles", "aria-valid-attr", "aria-valid-attr-value", "aria-prohibited-attr", "aria-command-name", "aria-toggle-field-name"], category: "accessibility", severity: "notice", title: "Atributos ARIA usados de forma errada", description: "Atributos de acessibilidade (aria-*) inválidos confundem leitores de tela mais do que ajudam.", recommendation: "Corrija ou remova os atributos aria listados." },
  { id: "lh-list-semantics", audits: ["list", "listitem", "definition-list", "dlitem"], category: "accessibility", severity: "notice", title: "Listas montadas com HTML errado", description: "Listas com itens fora de <ul>/<ol> são lidas de forma confusa por leitores de tela.", recommendation: "Coloque cada <li> dentro de <ul> ou <ol>." },
  { id: "lh-a11y-score", audits: ["__score:accessibility"], category: "accessibility", severity: "warning", title: "Nota de acessibilidade do Google abaixo de 90", description: "O Lighthouse do Google deu nota baixa de acessibilidade para a página inicial.", recommendation: "Corrija os itens de acessibilidade deste relatório: contraste, nomes de botões e links, rótulos de campos." },

  { id: "lh-target-size", audits: ["target-size"], category: "mobile", severity: "warning", title: "Botões e links pequenos ou colados demais no celular", description: "Áreas de toque menores que 24 px, ou muito próximas, fazem o visitante tocar no lugar errado.", recommendation: "Deixe botões e links com pelo menos 48x48 px de área de toque e espaço entre eles." },
  { id: "lh-console-errors", audits: ["errors-in-console"], category: "mobile", severity: "notice", title: "Erros de JavaScript no navegador", description: "A página gera erros no console do navegador. Partes do site podem não funcionar para o visitante.", recommendation: "Abra o site com F12 > Console e corrija os erros listados." },
  { id: "lh-deprecated-apis", audits: ["deprecations", "inspector-issues"], category: "mobile", severity: "notice", title: "Recursos do navegador que vão deixar de funcionar", description: "A página usa funções que o Chrome marcou como obsoletas.", recommendation: "Atualize as bibliotecas e plugins que usam essas funções." },
  { id: "lh-intrusive-permissions", audits: ["geolocation-on-start", "notification-on-start"], category: "mobile", severity: "notice", title: "Pedido de localização ou notificação ao abrir", description: "Pedir permissão logo que a página abre irrita o visitante e muitos saem do site.", recommendation: "Peça permissão só depois de uma ação do visitante (ex: clicar em \"Ativar avisos\")." },
];

function lighthouseCheck(r: LhRule): Check {
  return v2({
    id: r.id,
    category: r.category,
    severity: r.severity,
    title: r.title,
    description: r.description,
    recommendation: r.recommendation,
    run: ({ crawl }: CheckContext) => {
      const ps = crawl.pageSpeed;
      if (!ps) return { affectedUrls: [] };
      const scoreKey = r.audits[0].startsWith("__score:") ? (r.audits[0].slice(8) as keyof PageSpeedResult["scores"]) : null;
      if (scoreKey) {
        const s = ps.scores[scoreKey];
        return s !== undefined && s < 90
          ? { affectedUrls: [ps.url], description: { pt: `${r.description} Nota: ${s}/100.`, en: `${enDesc(r.id, r.description)} Score: ${s}/100.` } }
          : { affectedUrls: [] };
      }
      const failed = r.audits.map((id) => ps.audits[id]).filter((a) => a && a.score !== null && a.score < 0.9);
      if (!failed.length) return { affectedUrls: [] };
      const savings = failed.map((a) => a!.displayValue).filter(Boolean)[0];
      const items = [...new Set(failed.flatMap((a) => a!.items ?? []))].slice(0, 5);
      const savingsEnText = savings ? savingsEn(savings) : undefined;
      return {
        affectedUrls: [ps.url],
        description: {
          pt: `${r.description}${savings ? ` Medição do Google: ${savings}.` : ""}${items.length ? ` Exemplos: ${items.join("; ")}` : ""}`,
          en: `${enDesc(r.id, r.description)}${savingsEnText ? ` Google's measurement: ${savingsEnText}.` : ""}${items.length ? ` Examples: ${items.join("; ")}` : ""}`,
        },
      };
    },
  });
}

export const pageSpeedChecks: Check[] = [
  v2({
    id: "cwv-failing",
    category: "performance",
    severity: "critical",
    title: "Reprovado nas Core Web Vitals (usuários reais)",
    description: "Pelos dados reais de visitantes no Chrome, a página inicial está ruim em pelo menos uma das três métricas que o Google usa no ranking (LCP, INP ou CLS).",
    recommendation: "Comece pelos itens de velocidade deste relatório: imagem principal, JavaScript e elementos que pulam.",
    run: ({ crawl }) => {
      const f = crawl.pageSpeed?.field;
      const slow = f ? (["lcp", "inp", "cls"] as const).filter((k) => f[k]?.category === "SLOW") : [];
      return {
        affectedUrls: slow.length ? [crawl.pageSpeed!.url] : [],
        description: slow.length
          ? {
              pt: `Pelos dados reais de visitantes no Chrome, a página inicial está ruim em: ${slow.map((k) => k.toUpperCase()).join(", ")}. O Google usa essas métricas no ranking.`,
              en: `According to real visitor data from Chrome, the home page is poor on: ${slow.map((k) => k.toUpperCase()).join(", ")}. Google uses these metrics in its rankings.`,
            }
          : undefined,
      };
    },
  }),
  fieldCheck({ id: "cwv-lcp", key: "lcp", severity: "warning", title: "Conteúdo principal demora para aparecer (LCP)", what: "O LCP mede quanto tempo o maior elemento da tela (banner, foto, título) leva para aparecer.", good: "até 2,5 s", recommendation: "Comprima e priorize a imagem principal (fetchpriority=\"high\", sem lazy), use CDN e reduza scripts no topo." }),
  fieldCheck({ id: "cwv-inp", key: "inp", severity: "warning", title: "Página demora para responder ao toque (INP)", what: "O INP mede quanto tempo a página leva para reagir quando o visitante toca ou clica.", good: "até 200 ms", recommendation: "Reduza JavaScript pesado, adie scripts de terceiros e divida tarefas longas." }),
  fieldCheck({ id: "cwv-cls", key: "cls", severity: "warning", title: "Página pula enquanto carrega (CLS)", what: "O CLS mede o quanto o conteúdo se mexe sozinho enquanto a página carrega.", good: "até 0,1", recommendation: "Informe width/height nas imagens, reserve espaço para banners e anúncios e use font-display: swap.", fmt: (m, loc) => m.value.toLocaleString(loc, { maximumFractionDigits: 2 }) }),
  fieldCheck({ id: "cwv-fcp", key: "fcp", severity: "notice", title: "Primeira coisa na tela demora (FCP)", what: "O FCP mede quando aparece o primeiro texto ou imagem.", good: "até 1,8 s", recommendation: "Reduza CSS e scripts que bloqueiam a exibição e melhore o tempo do servidor." }),
  fieldCheck({ id: "cwv-ttfb", key: "ttfb", severity: "notice", title: "Servidor demora a responder para usuários reais (TTFB)", what: "O TTFB mede quanto o servidor demora para começar a responder, medido nos visitantes reais.", good: "até 0,8 s", recommendation: "Use cache de página, CDN perto do Brasil e uma hospedagem mais rápida." }),
  v2({
    id: "lab-performance-low",
    category: "performance",
    severity: "warning",
    title: "Nota de velocidade do Google abaixo de 50 no celular",
    description: "O PageSpeed Insights deu nota baixa de desempenho para a página inicial no celular.",
    recommendation: "Ataque primeiro imagens pesadas, JavaScript não usado e arquivos que bloqueiam a exibição.",
    run: ({ crawl }) => {
      const s = crawl.pageSpeed?.scores.performance;
      return s !== undefined && s < 50
        ? {
            affectedUrls: [crawl.pageSpeed!.url],
            description: {
              pt: `O PageSpeed Insights deu ${s}/100 de desempenho no celular para a página inicial.`,
              en: `PageSpeed Insights gave the home page a mobile performance score of ${s}/100.`,
            },
          }
        : { affectedUrls: [] };
    },
  }),
  ...LIGHTHOUSE_RULES.map(lighthouseCheck),
];

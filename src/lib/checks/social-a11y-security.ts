/** Ampliação v2: redes sociais (Open Graph/Twitter), acessibilidade, segurança e celular. */
import type { PageData } from "../crawler/types";
import { homeIf, homePage, isIndexable, pagesWhere, v2, type CheckContext } from "./types";

const og = (p: PageData, k: string) => p.social?.[k]?.trim() || "";
/** Só páginas que alguém compartilharia: indexáveis. */
const shareable = (ctx: CheckContext, pred: (p: PageData) => boolean) => pagesWhere(ctx, (p) => isIndexable(p) && pred(p));
const header = (p: PageData | undefined, k: string) => p?.fetch.headers[k] ?? null;

/**
 * Forma comparável de uma URL: acentos e %C3%A9 viram a mesma coisa, host em minúsculas, sem porta
 * padrão, sem # e sem barra final. "https://site.com/a-marca/" e "https://Site.com/a-marca" são iguais.
 */
export function sameUrlKey(raw: string, base: string): string {
  try {
    const u = new URL(raw.trim(), base);
    u.hash = "";
    let path = u.pathname;
    try {
      path = decodeURIComponent(path);
    } catch {
      // %xx inválido: compara como está
    }
    path = path.normalize("NFC").replace(/\/+$/, "");
    let search = u.search;
    try {
      search = decodeURIComponent(search);
    } catch {
      // idem
    }
    return `${u.protocol}//${u.host.toLowerCase()}${path}${search}`;
  } catch {
    return raw.trim().replace(/\/+$/, "");
  }
}

function homeHeaderMissing(ctx: CheckContext, pred: (h: Record<string, string>) => boolean) {
  return homeIf(ctx, (p) => p.url.startsWith("https:") && pred(p.fetch.headers));
}

export const socialA11ySecurityChecks = [
  // ---------- redes sociais ----------
  v2({
    id: "og-title-missing",
    category: "social",
    severity: "notice",
    title: "Sem og:title (título ao compartilhar)",
    description: "Quando alguém compartilha a página no WhatsApp, Facebook ou LinkedIn, o título vem do og:title. Sem ele, cada rede adivinha.",
    recommendation: "Adicione <meta property=\"og:title\" content=\"...\"> em cada página.",
    run: (ctx) => shareable(ctx, (p) => !og(p, "og:title")),
  }),
  v2({
    id: "og-description-missing",
    category: "social",
    severity: "notice",
    title: "Sem og:description (descrição ao compartilhar)",
    description: "A prévia do link no WhatsApp e nas redes fica sem a frase que convence a clicar.",
    recommendation: "Adicione <meta property=\"og:description\" content=\"...\">.",
    run: (ctx) => shareable(ctx, (p) => !og(p, "og:description")),
  }),
  v2({
    id: "og-image-missing",
    category: "social",
    severity: "warning",
    title: "Sem imagem de compartilhamento (og:image)",
    description: "Links compartilhados sem imagem recebem bem menos cliques no WhatsApp, Facebook e LinkedIn.",
    recommendation: "Crie uma imagem de 1200x630 px e declare em <meta property=\"og:image\" content=\"https://...\">.",
    run: (ctx) => shareable(ctx, (p) => !og(p, "og:image")),
  }),
  v2({
    id: "og-image-relative",
    category: "social",
    severity: "warning",
    title: "og:image com endereço relativo",
    description: "As redes sociais só leem a imagem se o endereço for completo (https://...). Com caminho relativo, a prévia sai sem imagem.",
    recommendation: "Use a URL completa da imagem no og:image.",
    run: (ctx) => shareable(ctx, (p) => !!og(p, "og:image") && !/^https?:\/\//i.test(og(p, "og:image"))),
  }),
  v2({
    id: "og-url-mismatch",
    category: "social",
    severity: "notice",
    title: "og:url diferente do endereço da página",
    description: "O og:url aponta para outro endereço (às vezes a home em todas as páginas). Curtidas e compartilhamentos vão para a página errada.",
    recommendation: "Use em og:url o mesmo endereço da canonical da página.",
    run: (ctx) =>
      shareable(ctx, (p) => {
        const u = og(p, "og:url");
        if (!u) return false;
        const o = sameUrlKey(u, p.url);
        return o !== sameUrlKey(p.canonical ?? p.url, p.url) && o !== sameUrlKey(p.url, p.url);
      }),
  }),
  v2({
    id: "og-type-missing",
    category: "social",
    severity: "notice",
    title: "Sem og:type",
    description: "O og:type diz se a página é um site, um artigo ou um produto. Sem ele, o Facebook assume \"website\" e ignora dados de artigo.",
    recommendation: "Use og:type=\"website\" na home e \"article\" nos posts.",
    run: (ctx) => shareable(ctx, (p) => !!og(p, "og:title") && !og(p, "og:type")),
  }),
  v2({
    id: "twitter-card-missing",
    category: "social",
    severity: "notice",
    title: "Sem twitter:card (prévia no X/Twitter)",
    description: "Sem a tag twitter:card, links no X aparecem como texto simples, sem imagem grande.",
    recommendation: "Adicione <meta name=\"twitter:card\" content=\"summary_large_image\">.",
    run: (ctx) => shareable(ctx, (p) => !og(p, "twitter:card")),
  }),
  v2({
    id: "favicon-missing",
    category: "social",
    severity: "notice",
    title: "Sem favicon (ícone do site)",
    description: "O ícone aparece na aba do navegador e ao lado do site nos resultados do Google no celular. Sem ele, aparece um globo genérico.",
    recommendation: "Crie um ícone quadrado (mínimo 48x48) e declare com <link rel=\"icon\" href=\"/favicon.png\">.",
    run: (ctx) => homeIf(ctx, (p) => p.favicon === false),
  }),

  // ---------- acessibilidade ----------
  v2({
    id: "a11y-link-no-text",
    category: "accessibility",
    severity: "warning",
    title: "Links sem texto (ícones sem nome)",
    description: "Links feitos só de ícone ou imagem sem descrição. Leitores de tela dizem só \"link\" e o Google não sabe para onde ele leva.",
    recommendation: "Adicione aria-label=\"...\" no link ou um alt na imagem dentro dele.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.emptyLinks ?? []).length > 0),
  }),
  v2({
    id: "a11y-button-no-text",
    category: "accessibility",
    severity: "warning",
    title: "Botões sem nome",
    description: "Botões só com ícone (menu, busca, fechar) sem texto ou aria-label. Quem usa leitor de tela não sabe o que eles fazem.",
    recommendation: "Adicione aria-label=\"Abrir menu\" (ou o que o botão faz) em cada botão de ícone.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.buttonsWithoutText ?? 0) > 0),
  }),
  v2({
    id: "a11y-input-no-label",
    category: "accessibility",
    severity: "warning",
    title: "Campos de formulário sem rótulo",
    description: "Campos sem <label> (só com placeholder) não dizem o que pedem para leitores de tela, e o placeholder some quando a pessoa digita.",
    recommendation: "Ligue cada campo a um <label for=\"id\">, ou use aria-label.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.inputsWithoutLabel ?? 0) > 0),
  }),
  v2({
    id: "a11y-iframe-no-title",
    category: "accessibility",
    severity: "notice",
    title: "Iframes sem título",
    description: "Vídeos e mapas embutidos (iframe) sem title não dizem o que contêm para leitores de tela.",
    recommendation: "Adicione title=\"Vídeo: ...\" ou title=\"Mapa: ...\" em cada iframe.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.iframesWithoutTitle ?? 0) > 0),
  }),
  v2({
    id: "a11y-positive-tabindex",
    category: "accessibility",
    severity: "notice",
    title: "Ordem de navegação pelo teclado forçada (tabindex > 0)",
    description: "tabindex com número positivo bagunça a ordem de quem navega com a tecla Tab.",
    recommendation: "Use tabindex=\"0\" ou \"-1\" e organize a ordem pelo próprio HTML.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.positiveTabindex ?? 0) > 0),
  }),
  v2({
    id: "a11y-duplicate-ids",
    category: "accessibility",
    severity: "notice",
    title: "IDs repetidos na página",
    description: "Dois elementos com o mesmo id quebram rótulos de formulário, âncoras e scripts.",
    recommendation: "Deixe cada id único na página.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.duplicateIds ?? []).length > 0),
  }),
  v2({
    id: "a11y-no-main",
    category: "accessibility",
    severity: "notice",
    title: "Sem região principal (<main>)",
    description: "A tag <main> diz onde está o conteúdo principal. Leitores de tela usam para pular menu e cabeçalho, e IAs para achar o texto que importa.",
    recommendation: "Envolva o conteúdo principal da página em <main>...</main>.",
    run: (ctx) => pagesWhere(ctx, (p) => p.hasMain === false && p.wordCount > 100),
  }),

  // ---------- segurança ----------
  v2({
    id: "http-not-redirected",
    category: "security",
    severity: "critical",
    title: "A versão http:// do site não redireciona para https://",
    description: "Quem digita o endereço sem https cai na versão insegura, e o Google vê dois sites iguais.",
    recommendation: "Redirecione todo acesso http:// para https:// com 301.",
    run: ({ crawl }) => {
      const h = crawl.probes?.http;
      if (!h || h.status !== 200 || !h.finalUrl.startsWith("http:")) return { affectedUrls: [] };
      // http:// responde 200, mas a página aponta a canonical para https:// e o https:// manda HSTS:
      // o Google indexa o https e o navegador que já visitou o site vai direto para ele. Falta só o 301.
      const hsts = !!crawl.pages[0]?.fetch.headers["strict-transport-security"];
      if (h.canonical?.startsWith("https://") && hsts)
        return {
          affectedUrls: [h.url],
          severity: "warning",
          description: {
            pt: `A versão http:// (${h.url}) responde 200 em vez de redirecionar. O estrago é pequeno: a página aponta a canonical para https:// e o site manda HSTS, então o Google fica com a versão https e quem já visitou o site é levado a ela. Falta só o redirecionamento 301 para quem chega pela primeira vez.`,
            en: `The http:// version (${h.url}) returns 200 instead of redirecting. The damage is small: the page's canonical points to https:// and the site sends HSTS, so Google keeps the https version and returning visitors are taken to it. Only the 301 redirect for first-time visitors is missing.`,
          },
        };
      return { affectedUrls: [h.url] };
    },
  }),
  v2({
    id: "cert-invalid",
    category: "security",
    severity: "critical",
    title: "Certificado de segurança inválido",
    description: "O navegador não confia no certificado do site (vencido, de outro domínio ou incompleto) e mostra uma tela de alerta antes de abrir.",
    recommendation: "Renove ou reinstale o certificado SSL no painel da hospedagem (o Let's Encrypt é grátis).",
    run: ({ crawl }) => ({
      affectedUrls: crawl.probes?.certError ? [crawl.origin] : [],
      description: crawl.probes?.certError
        ? {
            pt: `O navegador recusou o certificado: ${crawl.probes.certError}.`,
            // o crawler usa um texto em português quando o Node não informa o motivo
            en: `The browser rejected the certificate: ${crawl.probes.certError === "certificado não confiável" ? "certificate not trusted" : crawl.probes.certError}.`,
          }
        : undefined,
    }),
  }),
  v2({
    id: "cert-expiring",
    category: "security",
    severity: "warning",
    title: "Certificado de segurança vence em menos de 21 dias",
    description: "Se o certificado vencer, o site passa a mostrar um alerta de \"não seguro\" e perde visitas na hora.",
    recommendation: "Renove o certificado ou ative a renovação automática na hospedagem.",
    run: ({ crawl }) => {
      const d = crawl.probes?.certDaysLeft;
      return {
        affectedUrls: d !== null && d !== undefined && d >= 0 && d < 21 && !crawl.probes?.certError ? [crawl.origin] : [],
        description:
          d !== null && d !== undefined
            ? { pt: `O certificado vence em ${d} dia(s).`, en: `The certificate expires in ${d} ${d === 1 ? "day" : "days"}.` }
            : undefined,
      };
    },
  }),
  v2({
    id: "old-tls",
    category: "security",
    severity: "warning",
    title: "Protocolo de segurança antigo (TLS 1.0/1.1)",
    description: "O servidor ainda usa uma versão de TLS que os navegadores já consideram insegura.",
    recommendation: "Ative TLS 1.2 e 1.3 e desligue as versões antigas no servidor ou CDN.",
    run: ({ crawl }) => ({ affectedUrls: /^TLSv1(\.[01])?$/.test(crawl.probes?.tlsVersion ?? "") ? [crawl.origin] : [] }),
  }),
  v2({
    id: "hsts-weak",
    category: "security",
    severity: "notice",
    title: "HSTS com duração curta",
    description: "O cabeçalho HSTS existe, mas vale por menos de 6 meses. O ideal é 1 ano.",
    recommendation: "Use Strict-Transport-Security: max-age=31536000; includeSubDomains.",
    run: (ctx) => {
      const v = header(homePage(ctx), "strict-transport-security");
      const age = Number(v?.match(/max-age=(\d+)/i)?.[1] ?? NaN);
      return homeIf(ctx, () => !!v && Number.isFinite(age) && age < 15_552_000);
    },
  }),
  v2({
    id: "no-x-content-type-options",
    category: "security",
    severity: "notice",
    title: "Sem cabeçalho X-Content-Type-Options",
    description: "Sem \"nosniff\", o navegador pode interpretar arquivos de um jeito diferente do esperado, o que abre brecha para ataques.",
    recommendation: "Envie X-Content-Type-Options: nosniff.",
    run: (ctx) => homeHeaderMissing(ctx, (h) => !h["x-content-type-options"]),
  }),
  v2({
    id: "no-clickjacking-protection",
    category: "security",
    severity: "notice",
    title: "Site pode ser embutido em outros sites (clickjacking)",
    description: "Sem X-Frame-Options ou CSP frame-ancestors, outro site pode mostrar o seu dentro de um iframe e enganar o visitante.",
    recommendation: "Envie X-Frame-Options: SAMEORIGIN (ou Content-Security-Policy: frame-ancestors 'self').",
    run: (ctx) => homeHeaderMissing(ctx, (h) => !h["x-frame-options"] && !/frame-ancestors/i.test(h["content-security-policy"] ?? "")),
  }),
  v2({
    id: "no-csp",
    category: "security",
    severity: "notice",
    title: "Sem Content-Security-Policy",
    description: "A CSP limita de onde a página pode carregar scripts. Sem ela, um script injetado roda livre.",
    recommendation: "Comece com Content-Security-Policy-Report-Only e vá restringindo as origens.",
    run: (ctx) => homeHeaderMissing(ctx, (h) => !h["content-security-policy"] && !h["content-security-policy-report-only"]),
  }),
  v2({
    id: "no-referrer-policy",
    category: "security",
    severity: "notice",
    title: "Sem Referrer-Policy",
    // desde 2021 Chrome, Firefox e Safari já usam strict-origin-when-cross-origin quando o site não diz nada
    advisory: true,
    description: "O site não declara Referrer-Policy. Os navegadores atuais já usam um padrão seguro (outros sites só recebem o domínio, não o endereço completo), então isto é só uma garantia a mais.",
    recommendation: "Se quiser deixar explícito, envie Referrer-Policy: strict-origin-when-cross-origin.",
    run: (ctx) => homeHeaderMissing(ctx, (h) => !h["referrer-policy"]),
  }),
  v2({
    id: "server-version-exposed",
    category: "security",
    severity: "notice",
    title: "Servidor revela a versão do software",
    description: "Os cabeçalhos Server ou X-Powered-By mostram o programa e a versão (ex: PHP/7.4). Isso ajuda quem procura falhas conhecidas.",
    recommendation: "Esconda a versão (expose_php = Off no PHP, server_tokens off no Nginx, ServerTokens Prod no Apache).",
    run: (ctx) =>
      homeIf(ctx, (p) => /\d/.test(p.fetch.headers["server"] ?? "") || /\d/.test(p.fetch.headers["x-powered-by"] ?? "")),
  }),
  v2({
    id: "insecure-cookies",
    category: "security",
    severity: "notice",
    title: "Cookies sem a marcação Secure",
    description: "O site cria cookies sem Secure numa página https. Eles podem vazar se alguém acessar pela versão http.",
    recommendation: "Adicione Secure; HttpOnly; SameSite=Lax aos cookies.",
    run: (ctx) => homeIf(ctx, (p) => p.url.startsWith("https:") && !!p.fetch.headers["set-cookie"] && !/;\s*secure/i.test(p.fetch.headers["set-cookie"])),
  }),
  v2({
    id: "password-over-http",
    category: "security",
    severity: "critical",
    title: "Campo de senha em página sem HTTPS",
    description: "A página pede senha sem conexão segura. O Chrome mostra \"Não seguro\" e a senha pode ser interceptada.",
    recommendation: "Ative HTTPS no site inteiro.",
    run: (ctx) => pagesWhere(ctx, (p) => p.url.startsWith("http:") && !!p.passwordForm),
  }),
  v2({
    id: "form-insecure-action",
    category: "security",
    severity: "warning",
    title: "Formulário envia dados para endereço http://",
    description: "A página é https, mas o formulário manda os dados para um endereço inseguro. O navegador avisa o visitante.",
    recommendation: "Troque o action do formulário para https://.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.insecureFormAction),
  }),
  v2({
    id: "unsafe-target-blank",
    category: "security",
    severity: "notice",
    title: "Links externos em nova aba sem rel=\"noopener\"",
    // Chrome 88+, Firefox 79+ e Safari 12.1+ já aplicam noopener em target=_blank por padrão
    advisory: true,
    description: "Há links target=\"_blank\" para outros sites sem rel=\"noopener\". Os navegadores atuais já protegem a sua aba nesses links por padrão; o risco fica só em navegadores muito antigos.",
    recommendation: "Se quiser garantir também nos navegadores antigos, adicione rel=\"noopener\" aos links que abrem em nova aba.",
    run: (ctx) => pagesWhere(ctx, (p) => (p.unsafeBlankLinks ?? 0) > 0),
  }),

  // ---------- celular ----------
  v2({
    id: "plugins-used",
    category: "mobile",
    severity: "warning",
    title: "Conteúdo em plugin (Flash, <object>, <embed>)",
    description: "Celulares não rodam plugins. O conteúdo some para o visitante e para o Google.",
    recommendation: "Troque por HTML5 (vídeo, imagem ou iframe do YouTube).",
    run: (ctx) => pagesWhere(ctx, (p) => (p.plugins ?? 0) > 0),
  }),
];

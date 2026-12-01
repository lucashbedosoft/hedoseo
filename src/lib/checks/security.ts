import { defineCheck, pagesWhere } from "./types";

export const securityChecks = [
  defineCheck({
    id: "not-https",
    category: "security",
    severity: "critical",
    title: "Site sem HTTPS",
    description: "Páginas servidas por http:// são marcadas como \"Não seguro\" pelo Chrome e HTTPS é fator de ranqueamento.",
    recommendation: "Instale um certificado TLS (ex: Let's Encrypt) e redirecione todo http:// para https:// com 301.",
    run: (ctx) => pagesWhere(ctx, (p) => p.url.startsWith("http:")),
  }),
  defineCheck({
    id: "mixed-content",
    category: "security",
    severity: "warning",
    title: "Conteúdo misto (http dentro de https)",
    description: "Páginas HTTPS carregam recursos por http://, que o navegador bloqueia ou marca como inseguros.",
    recommendation: "Troque as URLs dos recursos para https://.",
    run: (ctx) => pagesWhere(ctx, (p) => p.mixedContent.length > 0),
  }),
  defineCheck({
    id: "no-hsts",
    category: "security",
    severity: "notice",
    title: "Sem cabeçalho HSTS",
    description: "Sem Strict-Transport-Security, o primeiro acesso por http:// pode ser interceptado.",
    recommendation: "Envie \"Strict-Transport-Security: max-age=31536000; includeSubDomains\".",
    run: (ctx) => {
      const home = ctx.htmlPages.find((p) => p.depth === 0);
      return { affectedUrls: home && home.url.startsWith("https:") && !home.fetch.headers["strict-transport-security"] ? [home.url] : [] };
    },
  }),
];

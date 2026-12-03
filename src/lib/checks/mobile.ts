import { defineCheck, pagesWhere } from "./types";

/** A viewport bloqueia o zoom: user-scalable=no/0 ou maximum-scale menor que 2. */
export function zoomBlocked(viewport: string): boolean {
  const v = viewport.toLowerCase();
  if (/user-scalable\s*=\s*(no|0)\b/.test(v)) return true;
  const max = v.match(/maximum-scale\s*=\s*([\d.]+)/);
  return !!max && Number(max[1]) < 2;
}

export const mobileChecks = [
  defineCheck({
    id: "viewport-missing",
    category: "mobile",
    severity: "critical",
    title: "Sem meta viewport",
    description: "Sem <meta name=\"viewport\">, o celular renderiza a página como desktop miniaturizado. O Google indexa pela versão mobile.",
    recommendation: "Adicione <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
    run: (ctx) => pagesWhere(ctx, (p) => !p.viewport),
  }),
  defineCheck({
    id: "viewport-not-responsive",
    category: "mobile",
    severity: "warning",
    title: "Viewport não responsivo",
    description: "A meta viewport existe mas não usa width=device-width (ou fixa uma largura em pixels). O celular mostra a página com a largura de um computador, miniaturizada.",
    recommendation: "Use <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
    // width=device-width é responsivo; zoom bloqueado é outro problema (viewport-zoom-blocked)
    run: (ctx) => pagesWhere(ctx, (p) => !!p.viewport && !/(^|[,;\s])width\s*=\s*device-width\b/i.test(p.viewport)),
  }),
  defineCheck({
    id: "viewport-zoom-blocked",
    category: "accessibility",
    severity: "notice",
    since: 3,
    title: "Zoom bloqueado no celular",
    description: "A meta viewport impede ou limita o zoom (user-scalable=no ou maximum-scale abaixo de 2). Quem enxerga pouco não consegue ampliar o texto no celular.",
    recommendation: "Tire user-scalable=no e maximum-scale da meta viewport: <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
    run: (ctx) => pagesWhere(ctx, (p) => !!p.viewport && zoomBlocked(p.viewport)),
  }),
  defineCheck({
    id: "html-lang-missing",
    category: "mobile",
    severity: "notice",
    title: "Atributo lang ausente no <html>",
    description: "Sem lang, leitores de tela e tradutores não sabem o idioma da página.",
    recommendation: "Adicione <html lang=\"pt-BR\"> (ou o idioma correto).",
    run: (ctx) => pagesWhere(ctx, (p) => !p.lang),
  }),
];

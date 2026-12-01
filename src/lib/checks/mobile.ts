import { defineCheck, pagesWhere } from "./types";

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
    description: "A meta viewport existe mas não usa width=device-width, ou bloqueia o zoom.",
    recommendation: "Use width=device-width, initial-scale=1 e não use user-scalable=no / maximum-scale=1.",
    run: (ctx) =>
      pagesWhere(
        ctx,
        (p) =>
          !!p.viewport &&
          (!/width\s*=\s*device-width/i.test(p.viewport) || /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/i.test(p.viewport)),
      ),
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

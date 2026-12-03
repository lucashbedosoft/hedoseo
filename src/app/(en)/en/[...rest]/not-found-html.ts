import { GUIDES_EN, guidePathEn } from "@/content/guides-en";
import { href } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";

/*
 * HTML da página 404 em inglês, servida com status 404 por route.ts.
 *
 * Por que não é uma página React: um notFound() chamado numa página dinâmica faz o Next 15 mandar um HTML
 * vazio (<html id="__next_error__">, sem lang e sem conteúdo) e montar a 404 só no navegador. O resultado é
 * aba com título errado, salto de layout e robôs vendo uma página vazia. A 404 em português não tem esse
 * problema porque o Next a gera estática (global-not-found.tsx); em inglês não há esse caminho, então a
 * página é montada aqui, pronta, no mesmo visual (cores e fontes da home, cabeçalho e rodapé do Shell).
 * Se mudar o visual do Shell (src/components/site/Shell.tsx), ajuste aqui também.
 */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CSS = `
@font-face{font-family:Fraunces;font-style:normal;font-weight:300 600;font-display:optional;src:url(/fonts/fraunces.woff2) format('woff2')}
@font-face{font-family:Fraunces;font-style:italic;font-weight:300 600;font-display:optional;src:url(/fonts/fraunces-italic.woff2) format('woff2')}
@font-face{font-family:'Hanken Grotesk';font-style:normal;font-weight:400 900;font-display:optional;src:url(/fonts/hanken-grotesk.woff2) format('woff2')}
:root{--bg:#141311;--raise:#24221f;--ivory:#ebe5d8;--stone:#9c9587;--brass:#c2a878;--soft:#d1ccc0;--hair:rgba(235,229,216,.11);--hair-2:rgba(235,229,216,.2);--text-2:rgba(235,229,216,.84)}
*{box-sizing:border-box;margin:0;padding:0}
html{background:var(--bg);color-scheme:dark}
body{min-height:100vh;display:flex;flex-direction:column;background:var(--bg);color:var(--ivory);font:400 16px/1.6 'Hanken Grotesk',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
:focus-visible{outline:2px solid var(--brass);outline-offset:3px}
.skip{position:absolute;left:16px;top:-80px;z-index:100;background:var(--ivory);color:var(--bg);padding:12px 18px;font-weight:600}
.skip:focus{top:16px}
.wrap{max-width:760px;margin:0 auto;padding:0 24px}
.top{display:flex;align-items:stretch;height:72px}
.logo{display:flex;align-items:center;gap:12px;padding:0 68px 0 32px;background:var(--raise);clip-path:polygon(0 0,100% 0,calc(100% - 36px) 100%,0 100%)}
.logo svg{width:26px;height:26px;flex:none}
.logo b{font:800 18px/1 'Hanken Grotesk',system-ui,sans-serif;letter-spacing:.08em}
.nav{margin-left:auto;display:flex;align-items:center;gap:38px;padding-right:46px}
.nav a{display:block;padding:15px 0;font:600 12px/1.3 'Hanken Grotesk',system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--stone)}
.nav a:hover{color:var(--ivory)}
main{flex:1;padding:120px 0 140px}
main:focus{outline:none}
.eyebrow{display:flex;align-items:center;gap:14px;font:600 12px/1.3 'Hanken Grotesk',system-ui,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--stone)}
.eyebrow::before{content:"";width:28px;height:1px;background:var(--brass);flex:none}
h1{margin-top:22px;font:300 clamp(40px,5vw,64px)/1.06 Fraunces,Georgia,'Times New Roman',serif;letter-spacing:-.02em}
h1 em{font-style:italic;color:var(--brass);white-space:nowrap}
.lead{margin-top:22px;max-width:34em;font-size:17px;color:var(--stone)}
.actions{display:flex;flex-wrap:wrap;gap:14px;margin-top:40px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:12px;min-height:52px;padding:0 30px;font:600 12.5px/1 'Hanken Grotesk',system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase}
.btn-solid{background:var(--soft);color:var(--bg)}
.btn-solid:hover{background:var(--ivory)}
.btn-ghost{border:1px solid var(--hair-2);color:var(--text-2)}
.btn-ghost:hover{color:var(--ivory);border-color:var(--stone)}
.links{display:grid;gap:4px;margin-top:56px;padding-top:28px;border-top:1px solid var(--hair);list-style:none}
.links a{display:inline-flex;min-height:44px;align-items:center;color:var(--text-2)}
.links a:hover{color:var(--ivory)}
footer{border-top:1px solid var(--hair);font-size:13.5px;color:var(--stone)}
footer .wrap{max-width:1200px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px;min-height:78px}
footer nav{display:flex;flex-wrap:wrap;gap:4px 22px}
footer a{display:inline-flex;align-items:center;min-height:44px}
footer a:hover{color:var(--ivory)}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media (max-width:760px){.wrap{padding:0 16px}.top{height:64px}.logo{padding:0 52px 0 16px}.nav{gap:16px;padding-right:16px}.nav a{font-size:11.5px;letter-spacing:.1em}.nav .hide-m{display:none}main{padding:72px 0 96px}}
`;

/** A página inteira, pronta para responder com status 404. */
export function englishNotFoundHtml(): string {
  const guides = GUIDES_EN.map((g) => `<li><a href="${esc(guidePathEn(g.slug))}">${esc(g.title)}</a></li>`).join("");
  const home = href("en", "home");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found | ${SITE_NAME}</title>
<meta name="robots" content="noindex, follow">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#141311">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/fraunces.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<style>${CSS}</style>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header class="top">
<a class="logo" href="${home}" aria-label="${SITE_NAME}, home"><svg viewBox="0 0 26 26" fill="none" aria-hidden="true"><path d="M4 3v20M4 13h12M16 3v20" stroke="currentColor" stroke-width="2"/><circle cx="21.5" cy="5" r="2.2" fill="#c2a878"/></svg><b>HEDOSEO</b></a>
<nav class="nav" aria-label="Main">
<a class="hide-m" href="${href("en", "audit")}">Audit</a>
<a class="hide-m" href="${href("en", "guides")}">Guides</a>
<a href="${href("en", "pricing")}">Pricing</a>
<a href="/en/login?next=%2Fen%2Fdashboard">Log in</a>
<a href="/" hreflang="pt-BR" lang="pt-BR">PT<span class="sr-only"> (Português)</span></a>
</nav>
</header>
<main id="content" tabindex="-1">
<div class="wrap">
<p class="eyebrow">Error 404</p>
<h1>This page <em>doesn&#39;t exist.</em></h1>
<p class="lead">The address may have changed, or there may be a typo in it. The links below take you to what Hedoseo has.</p>
<div class="actions">
<a class="btn btn-solid" href="${href("en", "audit")}">Audit my site for free</a>
<a class="btn btn-ghost" href="${home}">Go to the home page</a>
</div>
<ul class="links" aria-label="SEO guides">${guides}</ul>
</div>
</main>
<footer>
<div class="wrap">
<span>© 2026 Hedoseo</span>
<nav aria-label="Footer links">
<a href="${href("en", "audit")}">Free SEO audit</a>
<a href="${href("en", "pricing")}">Pricing</a>
<a href="${href("en", "guides")}">SEO guides</a>
<a href="${href("en", "about")}">About</a>
<a href="${href("en", "terms")}">Terms</a>
<a href="${href("en", "privacy")}">Privacy</a>
<a href="${home}">Home</a>
<a href="/" hreflang="pt-BR" lang="pt-BR">Português</a>
</nav>
</div>
</footer>
</body>
</html>
`;
}

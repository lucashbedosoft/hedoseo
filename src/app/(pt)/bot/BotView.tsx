import Link from "next/link";
import { Shell } from "@/components/site/Shell";
import { Mail } from "@/components/site/Legal";
import { BOT_FACTS, BOT_PATH, BOT_UPDATED } from "@/content/bot";
import { formatDate, formatNumber, href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { SITE_URL, organizationJsonLd } from "@/lib/site";
import "./bot.css";

/** Prazo da auditoria em texto: "45 segundos", "4,5 minutos". */
function duration(seconds: number, lang: Lang): string {
  if (seconds < 90) return lang === "en" ? `${seconds} seconds` : `${seconds} segundos`;
  const min = formatNumber(seconds / 60, lang === "en" ? "en" : "pt-BR", 1);
  return lang === "en" ? `${min} minutes` : `${min} minutos`;
}

/** Lista "250, 1.000 ou 2.500" / "250, 1,000 or 2,500". */
function list(nums: number[], lang: Lang): string {
  const f = nums.map((n) => formatNumber(n, lang === "en" ? "en" : "pt-BR"));
  return `${f.slice(0, -1).join(", ")} ${lang === "en" ? "or" : "ou"} ${f[f.length - 1]}`;
}

const ROBOTS_EXAMPLE = `User-agent: ${BOT_FACTS.token}\nDisallow: /`;

function jsonLd(lang: Lang) {
  const en = lang === "en";
  const url = `${SITE_URL}${BOT_PATH[lang]}`;
  const name = en ? "Hedoseo-Bot, the Hedoseo crawler" : "Hedoseo-Bot, o robô da Hedoseo";
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#page`,
        url,
        name,
        inLanguage: en ? "en" : "pt-BR",
        dateModified: BOT_UPDATED,
        isPartOf: { "@id": `${SITE_URL}/#site` },
        publisher: { "@id": `${SITE_URL}/#org` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: en ? "Home" : "Início", item: `${SITE_URL}${en ? "/en" : "/"}` },
          { "@type": "ListItem", position: 2, name: "Hedoseo-Bot", item: url },
        ],
      },
      organizationJsonLd(),
    ],
  };
}

/** Página do robô nos dois idiomas. As rotas são src/app/(pt)/bot/page.tsx e src/app/(en)/en/bot/page.tsx. */
export function BotView({ lang }: { lang: Lang }) {
  const en = lang === "en";
  const other: Lang = en ? "pt" : "en";
  return (
    <Shell lang={lang} altHref={BOT_PATH[other]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(lang)).replace(/</g, "\\u003c") }} />
      <main id="conteudo" tabIndex={-1} className="g-main bot">
        <div className="wrap">
          <header className="g-head">
            <p className="eyebrow">{en ? "Crawler" : "Robô"}</p>
            <h1>
              {en ? (
                <>
                  Hedoseo-Bot, <em>the Hedoseo crawler</em>
                </>
              ) : (
                <>
                  Hedoseo-Bot, <em>o robô da Hedoseo</em>
                </>
              )}
            </h1>
            <p className="g-date">
              {en ? "Updated" : "Atualizado em"}{" "}
              <time dateTime={BOT_UPDATED}>{formatDate(BOT_UPDATED, en ? "en" : "pt-BR")}</time>
            </p>
          </header>
          {en ? <English /> : <Portuguese />}
        </div>
      </main>
    </Shell>
  );
}

function Portuguese() {
  const f = BOT_FACTS;
  return (
    <div className="prose">
      <p>
        Se você encontrou o Hedoseo-Bot nos registros (logs) do seu servidor, esta página explica quem ele é, o que faz,
        quando aparece e como bloquear.
      </p>

      <h2>Como ele se identifica</h2>
      <p>Todo pedido do robô leva este User-Agent:</p>
      <p>
        <code>{f.userAgent}</code>
      </p>

      <h2>O que ele faz</h2>
      <p>
        O Hedoseo-Bot faz a auditoria de SEO técnico que alguém pediu na Hedoseo. Ele lê o HTML das páginas públicas, sem
        rodar JavaScript, e confere títulos, links, redirecionamentos, cabeçalhos e dados estruturados. Ele só faz pedidos
        GET e HEAD: não preenche formulários, não faz login e não clica em nada.
      </p>

      <h2>Quando ele visita</h2>
      <ul>
        <li>
          Quando alguém pede uma auditoria do site na Hedoseo. Como em outras ferramentas de SEO, qualquer pessoa pode pedir
          a auditoria de um site público.
        </li>
        <li>Uma vez por semana, se um assinante cadastrou o site no painel e deixou a reauditoria semanal ligada.</li>
      </ul>
      <p>Fora isso, ele não visita sites por conta própria: a Hedoseo não varre a web nem monta um índice de páginas.</p>

      <h2>Quantas páginas e em que ritmo</h2>
      <ul>
        <li>
          A auditoria grátis abre até {f.freePages} páginas. Nos planos pagos, até {list(f.paidPages, "pt")} páginas,
          conforme o plano de quem pediu.
        </li>
        <li>
          As páginas são abertas no máximo {f.freeConcurrency} de cada vez na auditoria grátis (até {f.maxConcurrency} no
          maior plano). Cada pedido espera no máximo {f.timeoutSeconds} segundos pela resposta.
        </li>
        <li>
          A auditoria inteira tem prazo: {duration(f.freeBudgetSeconds, "pt")} na grátis e até{" "}
          {duration(f.maxBudgetSeconds, "pt")} nos planos maiores. Terminado o prazo, o robô para, mesmo que falte
          página.
        </li>
        <li>
          Depois das páginas, ele confere com pedidos leves (HEAD, só cabeçalhos) se os links, imagens, scripts e CSS
          respondem. Essas conferências vão até o dobro do número de pedidos simultâneos das páginas.
        </li>
        <li>
          Ele também abre alguns endereços fixos: <code>/robots.txt</code>, os sitemaps, <code>/llms.txt</code>, a versão{" "}
          <code>http://</code> e a versão com ou sem <code>www</code> da página inicial, e um endereço que não existe, para
          ver se o site responde 404. E confere a validade do certificado HTTPS.
        </li>
      </ul>
      <p>
        A velocidade real, quando medida, vem do PageSpeed Insights do Google. Esses acessos aparecem nos registros como
        robô do Google (Chrome-Lighthouse), não como Hedoseo-Bot.
      </p>

      <h2>robots.txt</h2>
      <p>
        Antes de abrir as páginas internas, o robô lê o <code>/robots.txt</code> do site e pula as páginas bloqueadas para
        ele: pelo grupo <code>User-agent: {f.token}</code> ou, se esse grupo não existir, pelo grupo{" "}
        <code>User-agent: *</code>. A exceção é o endereço que a pessoa digitou para auditar: ele é aberto uma vez, no
        começo, para descobrir o endereço final do site (por exemplo, de http para https).
      </p>
      <p>
        Imagens, scripts e CSS usados pelas páginas são conferidos como um navegador faria, sem consultar o robots.txt. O
        robô também não lê a diretiva <code>Crawl-delay</code>: o ritmo já é limitado como descrito acima.
      </p>

      <h2>Como bloquear</h2>
      <p>Para bloquear o site inteiro, coloque no robots.txt:</p>
      <pre>
        <code>{ROBOTS_EXAMPLE}</code>
      </pre>
      <p>
        Para bloquear só uma parte, troque <code>/</code> pelo caminho, por exemplo <code>Disallow: /loja/</code>. Se
        preferir bloquear no servidor ou no firewall, use o User-Agent: o texto <code>{f.token}</code> vai em todo pedido.
        Não há lista fixa de IPs, porque o robô roda na nuvem da Vercel, em servidores que mudam.
      </p>

      <h2>Contato</h2>
      <p>
        Viu algo estranho, acessos demais ou quer falar sobre o robô? Escreva para <Mail /> com o domínio e, se possível,
        a data e a hora dos acessos. Para saber mais sobre a ferramenta, veja a página <Link href={href("pt", "about")}>Sobre</Link>.
      </p>
    </div>
  );
}

function English() {
  const f = BOT_FACTS;
  return (
    <div className="prose">
      <p>
        If you found Hedoseo-Bot in your server logs, this page explains what it is, what it does, when it shows up and how
        to block it.
      </p>

      <h2>How it identifies itself</h2>
      <p>Every request the crawler makes carries this User-Agent:</p>
      <p>
        <code>{f.userAgent}</code>
      </p>

      <h2>What it does</h2>
      <p>
        Hedoseo-Bot runs the technical SEO audit that someone requested on Hedoseo. It reads the HTML of public pages,
        without running JavaScript, and checks titles, links, redirects, headers and structured data. It only sends GET and
        HEAD requests: it doesn&apos;t fill in forms, log in or click anything.
      </p>

      <h2>When it visits</h2>
      <ul>
        <li>
          When someone requests an audit of the site on Hedoseo. As with other SEO tools, anyone can request an audit of a
          public website.
        </li>
        <li>Once a week, if a subscriber added the site to their dashboard and left the weekly re-audit on.</li>
      </ul>
      <p>Other than that, it doesn&apos;t visit sites on its own: Hedoseo doesn&apos;t crawl the web or build a page index.</p>

      <h2>How many pages, and how fast</h2>
      <ul>
        <li>
          A free audit opens up to {f.freePages} pages. Paid plans open up to {list(f.paidPages, "en")} pages, depending on
          the plan of whoever requested it.
        </li>
        <li>
          Pages are opened at most {f.freeConcurrency} at a time in a free audit (up to {f.maxConcurrency} on the largest
          plan). Each request waits at most {f.timeoutSeconds} seconds for a response.
        </li>
        <li>
          The whole audit has a time limit: {duration(f.freeBudgetSeconds, "en")} for a free audit and up to{" "}
          {duration(f.maxBudgetSeconds, "en")} on the larger plans. When time is up, the crawler stops, even if pages are
          left.
        </li>
        <li>
          After the pages, it sends light requests (HEAD, headers only) to check that links, images, scripts and CSS
          respond. These checks run at up to twice the number of simultaneous page requests.
        </li>
        <li>
          It also opens a few fixed addresses: <code>/robots.txt</code>, the sitemaps, <code>/llms.txt</code>, the{" "}
          <code>http://</code> version and the version with or without <code>www</code> of the home page, and an address
          that doesn&apos;t exist, to see whether the site answers with a 404. It also checks that the HTTPS certificate
          is valid.
        </li>
      </ul>
      <p>
        Real-world speed, when measured, comes from Google&apos;s PageSpeed Insights. Those requests show up in your logs as
        Google&apos;s crawler (Chrome-Lighthouse), not as Hedoseo-Bot.
      </p>

      <h2>robots.txt</h2>
      <p>
        Before opening inner pages, the crawler reads the site&apos;s <code>/robots.txt</code> and skips pages blocked for
        it: by the <code>User-agent: {f.token}</code> group or, if there is no such group, by the{" "}
        <code>User-agent: *</code> group. The exception is the address the person typed in to audit: it is opened once, at
        the start, to find the site&apos;s final address (for example, http to https).
      </p>
      <p>
        Images, scripts and CSS used by the pages are checked the way a browser would load them, without looking at
        robots.txt. The crawler doesn&apos;t read the <code>Crawl-delay</code> directive either: its pace is already
        limited as described above.
      </p>

      <h2>How to block it</h2>
      <p>To block the whole site, add this to robots.txt:</p>
      <pre>
        <code>{ROBOTS_EXAMPLE}</code>
      </pre>
      <p>
        To block only part of it, replace <code>/</code> with the path, for example <code>Disallow: /shop/</code>. If
        you&apos;d rather block it at the server or firewall, use the User-Agent: the text <code>{f.token}</code> is in every
        request. There is no fixed list of IP addresses, because the crawler runs on Vercel&apos;s cloud, on servers that
        change.
      </p>

      <h2>Contact</h2>
      <p>
        Noticed something odd, too many requests, or want to talk about the crawler? Email <Mail /> with the domain and,
        if possible, the date and time of the requests. To learn more about the tool, see the{" "}
        <Link href={href("en", "about")}>About</Link> page.
      </p>
    </div>
  );
}

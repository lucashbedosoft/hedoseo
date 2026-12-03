import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/site/Shell";
import { Mail } from "@/components/site/Legal";
import { href, languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_NAME, SITE_URL, organizationJsonLd } from "@/lib/site";

export const metadata: Metadata = {
  title: "Sobre a Hedoseo: como funciona a auditoria",
  description:
    "Quem faz a Hedoseo, o que a auditoria verifica, como ela funciona por dentro e o que a ferramenta não promete. Contato e suporte em português.",
  alternates: { canonical: "/sobre", languages: languageAlternates("/sobre") },
  openGraph: { ...ogBase("pt"), url: "/sobre", title: "Sobre a Hedoseo" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      url: `${SITE_URL}/sobre`,
      name: "Sobre a Hedoseo",
      inLanguage: "pt-BR",
      about: { "@id": `${SITE_URL}/#org` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Sobre", item: `${SITE_URL}/sobre` },
      ],
    },
    organizationJsonLd(),
  ],
};

export default function Sobre() {
  return (
    <Shell altHref={href("en", "about")}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main id="conteudo" tabIndex={-1} className="g-main">
        <div className="wrap">
          <header className="g-head">
            <p className="eyebrow">{SITE_NAME}</p>
            <h1>
              Sobre a <em>Hedoseo</em>
            </h1>
          </header>
          <div className="prose">
            <p>
              A Hedoseo é uma ferramenta de SEO feita no Brasil, em português, para quem tem um site e não tem tempo nem
              dinheiro para contratar uma agência só para descobrir o que está errado. Ela é mantida por uma pessoa física
              no Brasil, e o suporte é feito por e-mail: <Mail />.
            </p>

            <h2>Por que ela existe</h2>
            <p>
              As ferramentas de SEO conhecidas são boas, mas caras, em inglês e cheias de termos técnicos. Elas dizem
              &quot;título duplicado em 14 páginas&quot; e param aí. Quem tem uma loja, um consultório ou uma empresa de
              serviços fica sem saber se aquilo importa, quanto custa e como resolver.
            </p>
            <p>A Hedoseo tenta responder às três perguntas de uma vez: o que está errado, quanto isso custa e como corrigir.</p>

            <h2>O que a auditoria verifica</h2>
            <p>
              A Hedoseo visita as páginas públicas do site, como o robô do Google faria, e roda mais de 200 verificações
              técnicas:
            </p>
            <ul>
              <li>se o Google consegue entrar e indexar (robots.txt, sitemap, noindex, canonical, erros de página);</li>
              <li>títulos, descrições, headings, imagens e links internos e quebrados;</li>
              <li>velocidade, peso das páginas, celular, HTTPS e cabeçalhos de segurança;</li>
              <li>dados estruturados (Schema JSON-LD) e compartilhamento em redes sociais;</li>
              <li>preparo para buscas com IA (GEO): llms.txt, robôs das IAs e conteúdo que depende de JavaScript.</li>
            </ul>
            <p>
              Para cada problema, a Hedoseo mostra as páginas afetadas e uma correção pronta: o código para colar e um
              prompt para pedir a mudança a uma IA ou a quem cuida do site.
            </p>

            <h2>Como calculamos a perda em R$</h2>
            <p>
              A Hedoseo não tem acesso ao seu faturamento nem ao seu tráfego real. A perda em R$ é uma estimativa com
              premissas declaradas: visitas por página, taxa de conversão e ticket médio de um site pequeno ou médio
              brasileiro. Cada problema tira uma fração das visitas das páginas que ele atinge, e os problemas são somados
              sem contar a mesma visita duas vezes. O resultado aparece como uma faixa, para deixar claro que é ordem de
              grandeza, não uma promessa.
            </p>

            <h2>O que a Hedoseo não promete</h2>
            <ul>
              <li>Posição no Google, no Bing ou em qualquer buscador. Ninguém pode prometer isso com honestidade.</li>
              <li>
                Aparecer no ChatGPT, no Gemini ou no Perplexity. A Hedoseo verifica se o site deixa as IAs lerem o
                conteúdo, mas não consulta as IAs.
              </li>
              <li>Substituir estratégia de conteúdo e de marca. A auditoria cuida da base técnica, que vem antes.</li>
            </ul>

            <h2>Seus dados</h2>
            <p>
              A auditoria lê só páginas públicas. Não pedimos senha do seu site nem acesso ao painel. Os detalhes estão na{" "}
              <Link href="/privacidade">política de privacidade</Link> e nos <Link href="/termos">termos de uso</Link>.
            </p>

            <h2>Fale com a gente</h2>
            <p>
              Dúvidas, sugestões ou um resultado que pareceu errado: escreva para <Mail />. Se quiser ver a ferramenta
              funcionando, a <Link href="/auditoria">auditoria grátis</Link> leva cerca de um minuto, sem cadastro.
            </p>
          </div>
        </div>
      </main>
    </Shell>
  );
}

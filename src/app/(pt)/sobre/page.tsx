import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/site/Shell";
import { FounderCard, founderJsonLd } from "@/components/site/FounderCard";
import { Mail } from "@/components/site/Legal";
import { AuditCta } from "../guia/AuditCta";
import { href, languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_NAME, SITE_URL, organizationJsonLd } from "@/lib/site";

export const metadata: Metadata = {
  title: "Sobre a Hedoseo: como funciona a auditoria",
  description:
    "Quem faz a Hedoseo, o que a auditoria verifica e o que não faz, como a nota é calculada e o que a ferramenta não promete. Suporte em português.",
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
      about: {
        "@type": "Organization",
        "@id": `${SITE_URL}/#org`,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        ...(founderJsonLd("pt") && { founder: founderJsonLd("pt") }),
      },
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
              A Hedoseo é uma ferramenta de auditoria de SEO técnico feita no Brasil, em português, para quem tem um site
              e não tem tempo nem dinheiro para contratar uma agência só para descobrir o que está errado. Hoje ela é
              feita e mantida por uma pessoa só, e o suporte é por e-mail: <Mail />.
            </p>
          </div>

          <FounderCard lang="pt" />

          <div className="prose">
            <h2>O que a ferramenta faz</h2>
            <p>
              A Hedoseo visita as páginas públicas do site como um robô de busca: abre a página inicial, lê o
              robots.txt e o sitemap e segue os links internos até o limite de páginas do plano. Em cada página, roda
              as verificações técnicas e junta tudo num relatório:
            </p>
            <ul>
              <li>se o Google consegue entrar e indexar (robots.txt, sitemap, noindex, canonical, erros de página);</li>
              <li>títulos, descrições, headings, imagens, links internos e links quebrados;</li>
              <li>velocidade, peso das páginas, celular, HTTPS e cabeçalhos de segurança;</li>
              <li>dados estruturados (JSON-LD) e prévia ao compartilhar em redes sociais;</li>
              <li>acesso técnico dos robôs de IA (a parte de GEO).</li>
            </ul>
            <p>
              Para cada problema, o relatório mostra as páginas afetadas e o que fazer. Nos planos pagos, vem também uma
              correção pronta: o código para colar e um prompt para pedir a mudança a uma IA ou a quem cuida do site. A
              lista completa de verificações, por área, está na <Link href="/auditoria">página da auditoria</Link>.
            </p>

            <h2>O que ela não faz</h2>
            <ul>
              <li>
                <strong>Não promete posição no Google</strong>, no Bing ou em qualquer buscador. Ninguém pode prometer
                isso com honestidade. A auditoria cuida da base técnica; a posição depende também de conteúdo, links e
                concorrência.
              </li>
              <li>
                <strong>Não consulta as IAs.</strong> A parte de GEO verifica se o site deixa os robôs de IA (como GPTBot
                e ClaudeBot) entrarem e lerem o conteúdo. Ela não pergunta nada ao ChatGPT, ao Gemini ou ao Perplexity e
                não garante que o site apareça nas respostas deles.
              </li>
              <li>
                <strong>Não mexe no seu site.</strong> A correção pronta é um texto para você (ou a sua IA) aplicar. A
                Hedoseo não pede senha, não instala nada e não altera nenhuma página.
              </li>
              <li>
                <strong>Não vê o seu tráfego real.</strong> Ela não se conecta ao Google Search Console nem ao Analytics:
                tudo o que sabe vem das páginas públicas.
              </li>
              <li>
                <strong>Não lê o site inteiro em sites grandes.</strong> Cada plano tem um limite de páginas por análise,
                e a nota considera só as páginas rastreadas.
              </li>
            </ul>

            <h2 id="nota">Como a nota é calculada</h2>
            <p>
              Cada área (rastreamento, indexação, títulos, links, velocidade, segurança e as outras) começa com 100
              pontos. Cada problema encontrado tira pontos da sua área: mais se for grave, e mais se atingir uma parte
              maior das páginas. A nota geral é a média das áreas, com peso maior para o que impede o Google de achar e
              indexar o site.
            </p>
            <p>
              Um problema crítico põe um teto na nota geral, mesmo que o resto esteja em ordem: um site com uma falha
              grave não deveria parecer quase perfeito. As dicas, que são boas
              práticas sem efeito comprovado no ranking, aparecem no relatório mas não tiram pontos. Os pesos são
              ajustados conforme a ferramenta melhora.
            </p>

            <h2>E o valor em R$?</h2>
            <p>
              A Hedoseo não tem acesso ao seu faturamento nem ao seu tráfego. Por isso, sem os seus números, cada
              problema aparece com impacto alto, médio ou baixo, e não com um valor em reais tirado de médias. Quando você
              informa as visitas por mês, a taxa de conversão e o ticket médio, a conta usa esses números e mostra uma
              faixa, para deixar claro que é uma estimativa.
            </p>

            <h2>Seus dados</h2>
            <p>
              A auditoria lê só páginas públicas. Sem conta, o relatório não fica guardado nos nossos servidores. Os
              detalhes estão na <Link href="/privacidade">política de privacidade</Link> e nos{" "}
              <Link href="/termos">termos de uso</Link>.
            </p>

            <h2>Fale com a gente</h2>
            <p>
              Dúvidas, sugestões ou um resultado que pareceu errado: escreva para <Mail />. Resultado errado é o tipo de
              e-mail que mais ajuda.
            </p>
          </div>
          <AuditCta />
        </div>
      </main>
    </Shell>
  );
}

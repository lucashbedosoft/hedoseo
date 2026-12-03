import type { Metadata } from "next";
import Link from "next/link";
import { Legal, Mail } from "@/components/site/Legal";
import { href, languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Quais dados a Hedoseo coleta, para quê, com quem compartilha e como pedir acesso ou exclusão (LGPD).",
  alternates: { canonical: "/privacidade", languages: languageAlternates("/privacidade") },
  openGraph: { ...ogBase("pt"), url: "/privacidade", title: "Política de privacidade | Hedoseo" },
};

export default function Privacidade() {
  return (
    <Legal title={<>Política de <em>privacidade</em></>} name="Política de privacidade" path="/privacidade" altHref={href("en", "privacy")}>
      <p>
        Esta política explica quais dados pessoais a Hedoseo trata e por quê, conforme a Lei Geral de Proteção de Dados
        (Lei 13.709/2018). A Hedoseo é mantida por uma pessoa física no Brasil, que é a controladora dos dados. Contato
        para qualquer assunto de privacidade: <Mail />.
      </p>

      <h2>1. O que coletamos</h2>
      <ul>
        <li>
          <strong>Conta:</strong> e-mail e senha. A senha é guardada de forma cifrada pelo Supabase e não temos acesso a
          ela.
        </li>
        <li>
          <strong>Auditorias:</strong> os endereços dos sites que você analisa e os resultados, para montar o histórico e
          a reauditoria semanal.
        </li>
        <li>
          <strong>Auditoria grátis:</strong> se você deixar o e-mail depois da análise, guardamos o e-mail, o site
          analisado e a nota, para mandar o resumo e falar da Hedoseo com você. Para não receber mais, responda qualquer
          e-mail nosso com &quot;SAIR&quot;.
        </li>
        <li>
          <strong>Assinatura:</strong> plano, situação do pagamento e identificadores da Kiwify. Os dados do cartão
          ficam com a Kiwify e não passam pelos nossos servidores.
        </li>
        <li>
          <strong>Dados técnicos:</strong> endereço IP e registros de acesso, usados para segurança e para limitar abusos.
          A Hedoseo não usa cookies de publicidade nem ferramentas de rastreamento de terceiros.
        </li>
      </ul>

      <h2>2. Para que usamos</h2>
      <ul>
        <li>prestar o serviço que você contratou (base legal: execução de contrato);</li>
        <li>mandar e-mails sobre a sua conta, alertas de auditoria e avisos de cobrança (execução de contrato);</li>
        <li>mandar o resumo da auditoria grátis a quem deixou o e-mail e falar da Hedoseo (consentimento);</li>
        <li>evitar fraude e abuso, como excesso de auditorias (legítimo interesse);</li>
        <li>cumprir obrigações legais, como guardar registros de acesso por 6 meses (Marco Civil da Internet).</li>
      </ul>
      <p>Não vendemos dados pessoais e não usamos os seus dados para publicidade.</p>

      <h2>3. Cookies</h2>
      <p>
        Usamos apenas os cookies necessários para manter você conectado. Sem eles, o login não funciona. Não há cookies de
        análise ou de anúncios.
      </p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Só com os serviços que fazem a Hedoseo funcionar, e só o necessário para cada um:</p>
      <ul>
        <li>Vercel: hospedagem do site;</li>
        <li>Supabase: login e banco de dados;</li>
        <li>Kiwify: cobrança;</li>
        <li>Resend: envio de e-mails.</li>
      </ul>
      <p>
        Alguns desses serviços guardam dados fora do Brasil, com as garantias previstas na LGPD. Também podemos entregar
        dados a autoridades quando a lei exigir.
      </p>

      <h2>5. Por quanto tempo guardamos</h2>
      <p>
        Os dados da conta e das auditorias ficam guardados enquanto a conta existir. Se você pedir a exclusão, apagamos em
        até 30 dias, exceto o que a lei manda guardar por mais tempo, como registros de pagamento.
      </p>

      <h2>6. Seus direitos</h2>
      <p>
        Você pode pedir a qualquer momento: confirmação de que tratamos seus dados, acesso a eles, correção, exclusão,
        portabilidade, informação sobre com quem compartilhamos e revogação do consentimento. Escreva para <Mail /> com o
        e-mail da sua conta. Respondemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de
        Dados (ANPD).
      </p>

      <h2>7. Segurança</h2>
      <p>
        O site usa HTTPS, as senhas ficam cifradas e o acesso ao banco é restrito ao servidor. Se acontecer um incidente que
        possa trazer risco a você, avisamos você e a ANPD.
      </p>

      <h2>8. Mudanças</h2>
      <p>
        Se esta política mudar, a data no topo muda junto, e mudanças importantes são avisadas por e-mail. Veja também os{" "}
        <Link href="/termos">Termos de uso</Link>.
      </p>
    </Legal>
  );
}

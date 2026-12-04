import type { Metadata } from "next";
import Link from "next/link";
import { Legal, Mail } from "@/components/site/Legal";
import { href, languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_HOST } from "@/lib/site";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: "Regras de uso da Hedoseo: auditoria de SEO, planos, pagamento, cancelamento e responsabilidades.",
  alternates: { canonical: "/termos", languages: languageAlternates("/termos") },
  openGraph: { ...ogBase("pt"), url: "/termos", title: "Termos de uso | Hedoseo" },
};

export default function Termos() {
  return (
    <Legal title={<>Termos de <em>uso</em></>} name="Termos de uso" path="/termos" altHref={href("en", "terms")}>
      <p>
        Estes termos valem para quem usa o site {SITE_HOST} e os serviços da Hedoseo. A Hedoseo é mantida por uma
        pessoa física no Brasil. Ao criar uma conta ou fazer uma auditoria, você concorda com o que está abaixo. Dúvidas:{" "}
        <Mail />.
      </p>

      <h2>1. O que a Hedoseo faz</h2>
      <p>
        A Hedoseo visita as páginas públicas de um site, aponta problemas técnicos de SEO e sugere como corrigir, com
        trechos de código, prompts para ferramentas de IA e uma estimativa de quanto esses problemas podem custar por mês.
      </p>
      <p>
        Os resultados são automáticos e servem de orientação. A estimativa em R$ é uma conta com premissas, não uma
        promessa de faturamento. Não garantimos posição no Google, no Bing ou em qualquer buscador.
      </p>

      <h2>2. Sua conta</h2>
      <ul>
        <li>Você precisa informar um e-mail válido e manter a sua senha em segredo.</li>
        <li>Você responde pelo que for feito com a sua conta.</li>
        <li>Para usar a Hedoseo é preciso ter 18 anos ou mais, ou autorização de um responsável.</li>
      </ul>

      <h2>3. Uso permitido</h2>
      <p>Você pode auditar os seus sites e os de clientes que autorizaram. Não é permitido:</p>
      <ul>
        <li>usar a Hedoseo para sobrecarregar, atacar ou testar a segurança de sites de terceiros;</li>
        <li>tentar burlar os limites do plano, por exemplo criando várias contas grátis;</li>
        <li>revender o acesso à conta ou copiar a ferramenta de forma automatizada.</li>
      </ul>
      <p>Contas que fizerem isso podem ser suspensas.</p>

      <h2>4. Planos e pagamento</h2>
      <p>
        Os planos, limites e preços estão em <Link href="/precos">/precos</Link>. O plano Grátis não pede cartão. Os planos
        pagos são cobrados pela Kiwify, no Pix ou no cartão, com ativação imediata:
      </p>
      <ul>
        <li>no cartão, a assinatura renova sozinha (todo mês no mensal, uma vez por ano no anual) até você cancelar;</li>
        <li>no Pix, o pagamento libera o período pago (30 dias no mensal, 1 ano no anual).</li>
      </ul>
      <p>
        Se o preço de um plano mudar, avisamos por e-mail com pelo menos 30 dias de antecedência, e o preço novo só vale
        a partir da renovação seguinte.
      </p>

      <h2>5. Cancelamento e reembolso</h2>
      <p>
        Você pode cancelar quando quiser, pelo painel ou escrevendo para <Mail />. O plano continua ativo até o fim do
        período já pago e depois volta para o Grátis.
      </p>
      <p>
        Pelo Código de Defesa do Consumidor, você pode desistir da primeira contratação em até 7 dias e receber o valor
        de volta. Basta pedir por e-mail dentro desse prazo.
      </p>

      <h2>6. Disponibilidade</h2>
      <p>
        Trabalhamos para manter a Hedoseo no ar, mas podem acontecer paradas para manutenção ou por falhas de serviços que
        usamos. Alguns sites bloqueiam visitas automáticas, e nesses casos a auditoria pode sair incompleta.
      </p>

      <h2>7. Responsabilidade</h2>
      <p>
        Revise cada correção antes de aplicar e mantenha cópia de segurança do seu site. A Hedoseo não responde por
        alterações feitas no seu site, por você ou por uma IA, a partir das sugestões. Nada nestes termos limita direitos
        que a lei garante ao consumidor.
      </p>

      <h2>8. Seus dados</h2>
      <p>
        O que coletamos e por quê está na <Link href="/privacidade">Política de privacidade</Link>.
      </p>

      <h2>9. Mudanças nestes termos</h2>
      <p>
        Se estes termos mudarem, a data no topo da página muda junto. Mudanças importantes são avisadas por e-mail a
        quem tem conta.
      </p>

      <h2>10. Lei e foro</h2>
      <p>Estes termos seguem a lei brasileira. Fica eleito o foro do domicílio do consumidor.</p>
    </Legal>
  );
}

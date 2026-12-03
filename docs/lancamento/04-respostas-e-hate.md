# Respostas prontas, críticas e como lidar com remoção e ban

## Regra de ouro

1. **Concorde com o que for verdade.** Primeiro diga o que a pessoa acertou, depois explique.
2. **Corrija rápido** e volte no mesmo comentário: "Corrigido, obrigado." (só depois de estar no ar).
3. **Nunca discuta** com quem só quer brigar. Uma resposta curta e factual; se a pessoa insistir, pare.
4. **Sempre diga que você é o desenvolvedor** e que há plano pago.
5. **Nunca invente.** Se não sabe, diga "não sei, vou verificar" e verifique.
6. Sem rosto não é sem responsabilidade: assine como "o desenvolvedor".

Tom: curto, sem emoji, sem "ótima pergunta!", sem texto de vendas. Troque os [COLCHETES].

---

## A. Hedoseo

**"Mais um wrapper de GPT?"**
> Justo perguntar. O rastreamento e as verificações são código próprio: a ferramenta visita o site, lê robots.txt, sitemap e HTML e aplica regras determinísticas. Não é um prompt em cima da URL. [CONFERIR: se o site usa IA em alguma parte, diga exatamente onde.] O que o plano pago acrescenta é um texto pronto para pedir a correção a uma IA ou ao seu dev, e isso é bem mais simples. Se quiser, rode e compare com o que você sabe do seu site.

**"Por que não Semrush ou Ahrefs?"**
> Se você já paga por um deles, a Hedoseo não substitui: eles têm backlinks, palavras-chave e dados de tráfego que eu não tenho e não finjo ter. A minha parte é só a auditoria técnica do site, em português e em reais, para quem não precisa do resto. Sou o desenvolvedor, então tenho interesse. Screaming Frog também é ótimo e tem versão grátis.

**"Como vocês ganham dinheiro?"**
> Planos pagos. O grátis tem 5 auditorias por mês, até 25 páginas e 1 site. O pago (a partir de R$ 50/mês) tem mais páginas, reauditoria semanal com alerta por e-mail e a correção pronta com os dados do seu site. Sem anúncio e não vendo dados. [CONFERIR com /privacidade.]

**"Isso melhora meu ranking?"**
> Não prometo isso. SEO técnico é a base: se o Google não consegue acessar ou entender as páginas, o resto não adianta. Mas posição depende de conteúdo, links e concorrência, e a ferramenta não vê seu tráfego.

**"Achei um falso positivo" (a mais importante)**
> Obrigado por avisar, é exatamente o tipo de erro que quero achar. Pode me mandar a URL, o que a ferramenta disse e o que é verdade? Vou conferir e te respondo aqui.
> (depois de corrigir) Corrigido: [o que mudou]. Pode rodar de novo? Obrigado, a ferramenta ficou melhor por causa disso.
> (se não for um erro) Conferi: [o que o código vê, por que acusa]. Entendo que no seu caso [contexto] seja diferente. Vou [anotar como dica sem peso / melhorar a mensagem]. Se achar que ainda está errado, me diga.

**"A nota do meu site é injusta"**
> Entendo. A nota é a média de áreas, com um teto quando há problema crítico, então um erro grave pesa muito. Me manda a URL: eu confiro se o problema que puxou a nota é real. Se for falso, corrijo; se for real, mostro onde ver. Nota é só um resumo, o que vale é a lista de problemas.

**"Por que pedir e-mail?"**
> [CONFERIR o que o site faz hoje.] A auditoria grátis [roda sem conta / mostra os principais problemas sem cadastro]. O e-mail é pedido só para [salvar o relatório completo / liberar o detalhe de todos os problemas]. Se isso atrapalha, me diga onde: quero que o essencial seja visto sem barreira.

**"Cadê o fundador? Quem é você?"**
> Sou uma pessoa só, no Brasil. Prefiro não colocar nome e foto por enquanto, e entendo que isso pese na hora de confiar. O suporte é pelo e-mail suporte@hedoseo.com.br e a página /sobre diz o que a ferramenta faz e o que não faz. Se algum dia eu mudar isso, aviso.

**"Preço caro" / "Preço barato demais, desconfio"**
> Caro: o plano grátis cobre o básico (5 auditorias por mês, 25 páginas). Se não for suficiente, diga o que falta; o Starter é R$ 50/mês, ou R$ 390/ano. Barato: sou solo, sem time de vendas nem escritório; o custo é o servidor e o meu tempo. Não competimos em número de recursos com o Semrush.

**"O 'conserta pra mim' não conserta nada"**
> Tem razão em estranhar o nome. A ferramenta não altera o seu site: entrega o código para colar e um texto para pedir a correção. [CONFERIR se o nome já mudou.]

**"Seu próprio site tem problemas" (casa de ferreiro)**
> Verdade. Vou olhar [item]. Rodo a ferramenta no próprio site e publico o resultado, com o que ainda está pendente. [Só diga isso se o dono fizer.]

**"Seu check X contradiz o Google"** (ex.: proporção texto/HTML, llms.txt, H1 múltiplo)
> Você tem razão que o Google disse [o que o Google disse, com link]. Por isso [removi esse check / ele aparece só como dica, sem peso na nota]. [CONFERIR o estado real no código.]

---

## B. Hedo Finance

Nunca opine sobre ativo. Todas as respostas valem para os dois idiomas.

**"De onde vem o dado?"**
> Cotação: [fonte], com atraso de 15 min. Fundamentos: [fonte]. FIIs: informe mensal da CVM. Proventos: B3. UCITS (TER, AUM): conferidos no justETF para 52 ETFs, com data e fonte na ficha. Está em [página de metodologia]. Se algum número divergir do da sua corretora, me diga ticker e campo. [CONFERIR as fontes na página de metodologia antes de usar.]

**"Isso é recomendação de investimento?"**
> Não. Não recomendo ativos, não indico compra ou venda e não prevejo preço. O site mostra dados e ferramentas de consulta, com as fontes. Decisão de investimento é sua ou de um profissional habilitado. Sou o desenvolvedor, não analista.

**"Por que não Status Invest ou Investidor10?"**
> Se você já usa e gosta, continue: são ótimos e têm muito mais histórico que o meu. O que eu tento fazer diferente: sem anúncios (no plano grátis também), B3, EUA e ETFs UCITS na mesma tela, em reais. Sou o desenvolvedor e há plano pago. Se achar dado meu diferente do deles, me diga: costumo comparar e corrijo.

**"Como ganham dinheiro?"**
> Plano PRO: R$ 29,99/mês ou R$ 199,99/ano, com garantia de 7 dias. Sem anúncios e [CONFERIR: não vendo dados de usuários; ver /privacidade]. O grátis inclui 3 perguntas por dia na IA.

**"A IA é um GPT/wrapper? Ela recomenda?"**
> Ela explica os dados do site em linguagem simples. Não recomenda ativos e não prevê preço. A resposta usa os números que a ficha mostra. 3 perguntas por dia no grátis; o PRO tem limite diário alto. [CONFERIR: o texto fixo da IA hoje não pode se chamar "Analista".]

**"Achei um número errado" (a mais importante)**
> Obrigado. Qual ticker e qual campo? Vou comparar com [fonte] e te respondo aqui. (depois de corrigir) Corrigido: [o que mudou]. Obrigado por avisar.

**"O PRO tem 'sem limite', mas vi um teto"**
> Tem razão: o PRO tem um limite diário alto de perguntas (500 por padrão), para evitar abuso. Vou ajustar o texto do site para dizer isso claramente. [FAÇA o ajuste ou mude o código antes de repetir "sem limite".]

**"Preço"**
> R$ 29,99/mês ou R$ 199,99/ano (garantia de 7 dias, Pix ou cartão). O grátis inclui fichas, rankings e comparador sem anúncios. Se o PRO não vale para você, o grátis continua inteiro.

**"Cadê o fundador?"** (igual à do Hedoseo, com contato@hedofinance.com.br)

**"Pedem opinião: 'PETR4 é boa?'"**
> Não recomendo nada. Posso mostrar onde ver o dado (P/L, dividendos, histórico) e a fonte; a decisão é sua ou de um profissional habilitado.

---

## C. Como registrar e priorizar bugs que os comentários revelam

1. Crie uma planilha (Google Sheets) com colunas: data, post, usuário, site/ticker, o que disse, o que é verdade, severidade, status, link do comentário.
2. Responda no comentário: "Anotei, obrigado."
3. Severidade:
   - **Alta**: dado ou achado errado em site conhecido, falso positivo crítico, número financeiro errado, qualquer coisa que soe como recomendação (Hedo Finance), falha de cobrança. Corrigir em até 24 h, ou retirar o item.
   - **Média**: texto enganoso, nota estranha, campo faltando, página de metodologia que não bate. Corrigir em até 1 semana.
   - **Baixa**: sugestão de recurso, visual. Registrar e agrupar; se 3 pessoas pedirem, sobe.
4. Corrigido? Volte no comentário original ("Corrigido, obrigado") e acrescente na página de "erros corrigidos" se existir. Se não existir, crie uma (ideia boa e barata para confiança; peça a mim para implementar).
5. Se o erro for do tipo que invalida o post ("a nota 0 do site X"), peça aos mods para editar ou edite o post com "Editado: corrigido em [data]".

## D. Como NÃO brigar

- Responda uma vez com fato, nunca duas vezes com defesa.
- Nada de "você não entendeu". Diga "talvez eu não tenha explicado bem".
- Ironia e sarcasmo não funcionam sem rosto.
- Não responda quando estiver irritado: espere 30 minutos.
- Não peça votos, não use outra conta para defender, não apague comentários críticos.
- Se a crítica for abusiva, ignore e use o botão de denunciar.
- Se um mod pedir para parar, pare e agradeça.

## E. Se for removido ou banido

1. **Removido**: não repostar, não editar para burlar. Mensagem aos mods:
> Olá. Meu post [link] foi removido. Sou o desenvolvedor do projeto e queria entender qual regra quebrei para não repetir. Também gostaria de saber se há um thread ou formato em que seja permitido compartilhar. Obrigado pelo trabalho de vocês.
2. **Antes de postar nos subs restritos** (r/bigseo, r/brasil, r/investimentos, r/SaaS):
> Olá, mods. Desenvolvi [descrição de 1 linha] e gostaria de compartilhar na comunidade. Sou o desenvolvedor, o projeto tem plano pago e já dou o aviso no post. Posso postar [tipo de conteúdo: bastidor técnico / oferta de rodar a ferramenta nos sites de quem pedir]? Se preferir outro formato ou thread, sigo. Obrigado.
3. **Banido do sub**: não crie outra conta. Peça revisão uma vez, com educação. Se não responderem, siga adiante sem aquele sub.
4. **Banido do Reddit**: não crie conta nova para postar o mesmo. Mantenha TabNews e o site. Contate o suporte do Reddit uma vez.
5. **Em qualquer caso**: registre na planilha do que aconteceu, o que disseram, e ajuste o roteiro.

## F. Gatilhos de hate para checar antes de cada post (resumo)

Promessa de ranking; R$ perdido inventado; check que o Google já desmentiu; falso positivo em site famoso; e-mail antes do resultado; "wrapper"; preço sem comparação honesta; sem rosto e sem transparência; marketing exagerado. No Hedo Finance: número divergente entre telas; qualquer palavra de recomendação; paywall que parece isca; "Conformidade CVM".

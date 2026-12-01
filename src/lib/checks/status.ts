import { defineCheck } from "./types";

export const statusChecks = [
  defineCheck({
    id: "page-4xx",
    category: "crawlability",
    severity: "critical",
    title: "Páginas retornando erro 4xx",
    description: "Páginas internas linkadas pelo site respondem com erro de cliente (ex: 404). Usuários e buscadores caem num beco sem saída.",
    recommendation: "Restaure o conteúdo, redirecione (301) para a página equivalente ou remova os links que apontam para essas URLs.",
    run: ({ crawl }) => ({
      affectedUrls: crawl.pages.filter((p) => p.fetch.status >= 400 && p.fetch.status < 500).map((p) => p.fetch.url),
    }),
  }),
  defineCheck({
    id: "page-5xx",
    category: "crawlability",
    severity: "critical",
    title: "Páginas com erro de servidor (5xx)",
    description: "O servidor falhou ao responder estas páginas. Erros 5xx recorrentes fazem o Google reduzir o rastreamento do site.",
    recommendation: "Verifique os logs do servidor para essas rotas e corrija a causa do erro.",
    run: ({ crawl }) => ({ affectedUrls: crawl.pages.filter((p) => p.fetch.status >= 500).map((p) => p.fetch.url) }),
  }),
  defineCheck({
    id: "page-unreachable",
    category: "crawlability",
    severity: "critical",
    title: "Páginas inacessíveis",
    description: "Não foi possível obter resposta destas páginas (timeout, erro de DNS ou conexão recusada).",
    recommendation: "Confirme que o servidor responde a essas URLs em menos de 10 segundos e sem bloquear robôs.",
    // loops de redirecionamento têm check próprio (redirect-loop)
    run: ({ crawl }) => ({ affectedUrls: crawl.pages.filter((p) => p.fetch.status === 0 && !/loop|demais/i.test(p.fetch.error ?? "")).map((p) => p.fetch.url) }),
  }),
  defineCheck({
    id: "redirect-chain",
    category: "crawlability",
    severity: "warning",
    title: "Cadeias de redirecionamento",
    description: "Estas URLs passam por 2 ou mais redirecionamentos até a página final, o que desperdiça orçamento de rastreamento e atrasa o carregamento.",
    recommendation: "Faça cada URL antiga redirecionar direto (um único 301) para o destino final.",
    run: ({ crawl }) => ({ affectedUrls: crawl.pages.filter((p) => p.fetch.redirectChain.length >= 2).map((p) => p.fetch.url) }),
  }),
  defineCheck({
    id: "temporary-redirect",
    category: "crawlability",
    severity: "notice",
    title: "Redirecionamentos temporários (302/307)",
    description: "Redirecionamentos temporários não consolidam a autoridade na URL de destino.",
    recommendation: "Se a mudança é permanente, use 301 ou 308.",
    run: ({ crawl }) => ({
      affectedUrls: crawl.pages
        .filter((p) => p.fetch.redirectChain.some((h) => h.status === 302 || h.status === 307))
        .map((p) => p.fetch.url),
    }),
  }),
  defineCheck({
    id: "internal-links-to-redirects",
    category: "links",
    severity: "notice",
    title: "Links internos apontando para redirecionamentos",
    description: "O site linka para URLs internas que redirecionam. Cada clique e cada visita do robô paga um salto extra.",
    recommendation: "Atualize os links para apontar direto para a URL final.",
    run: ({ crawl }) => ({
      affectedUrls: crawl.pages
        .filter((p) => p.depth > 0 && p.fetch.redirectChain.length > 0)
        .flatMap((p) => [...(crawl.inlinks.get(p.fetch.url) ?? [])]),
    }),
  }),
];

# Outros idiomas e moedas

Hoje a Hedoseo existe só em português do Brasil, com preços em reais e pagamento pelo Mercado Pago. O código já está
preparado para receber outros idiomas sem mudar as páginas atuais.

## O que já está pronto

- `src/lib/i18n.ts`: lista de idiomas (`LOCALES`), formatação de dinheiro, números e datas (`formatMoney`,
  `formatNumber`, `formatDate`) e as tags hreflang (`languageAlternates`).
- A perda em R$ (`src/lib/loss.ts`) e as datas dos guias já usam essas funções.
- Home, guias e sitemap publicam hreflang `pt-BR` e `x-default`.
- `<html lang>` e `og:locale` vêm de `DEFAULT_LOCALE`.

## Para abrir um idioma (ex.: inglês em /en)

1. Em `src/lib/i18n.ts`, acrescente `"en"` ao tipo `LocaleCode` e a `LOCALES`, com `prefix: "/en"`, a moeda e o fuso.
2. Crie as páginas em `src/app/en/...`. A home em inglês pode ser outro HTML estático em `public/` com um rewrite em
   `next.config.ts`, como a de hoje.
3. Liste cada página traduzida em `TRANSLATED_PATHS` (ex.: `"/": { en: "/en" }`). O sitemap e as tags hreflang das
   páginas em português passam a apontar para a tradução sozinhos. Na home estática, acrescente a tag à mão.
4. Traduza os textos da auditoria (`src/lib/checks`, `src/lib/fixes`) antes de divulgar: hoje o relatório sai em
   português.
5. Preços em outra moeda precisam de outro meio de pagamento: o Mercado Pago da conta atual cobra em reais.

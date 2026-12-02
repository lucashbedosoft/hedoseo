# CLAUDE.md — Regras de economia de tokens (obrigatórias)

## 1. Leitura de arquivos
- Nunca leia arquivos grandes inteiros.
- Localize antes de ler: `grep -n`, `find`, `rg`.
- Leia apenas o trecho necessário (`Read` com `offset`/`limit`, ou `sed -n 'X,Yp'`).

## 2. Comandos de terminal
- Filtre sempre a saída de testes, build, lint e git para mostrar só erros ou o resumo final.
  - Ex.: `npm test 2>&1 | tail -n 30`, `npm run build 2>&1 | grep -iE "error|warn" | head -n 30`, `git log --oneline -n 10`.
- Nunca despeje logs completos no contexto.

## 3. Respostas
- Ultra diretas: sem introduções, sem explicações óbvias, sem repetições, sem resumos redundantes.

## 4. Edição de código
- Mostre apenas o bloco alterado, nunca o arquivo completo.
- Prefira edições pontuais (`Edit`) a reescrever arquivos inteiros.

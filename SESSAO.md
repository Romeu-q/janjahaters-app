# Continuação de sessão — janjahaters-app (2026-12-19)

## Problema relatado
"Não consigo entrar no servidor pelo convite."

## Causa encontrada
- Não há servidor de convites: o convite é a própria chave da sala P2P (trystero).
  - Código: `JANJA-XXXX-XXXX-XXXX-XXXX-XXXX`
  - Link: `https://romeu-q.github.io/janjahaters-app/#JANJA-…`
- As caixas "Link ou código de convite" (onboarding `#suCode` e diálogo "+" `#nsCode`) faziam `parseCode(raw.split('/').pop())`.
- Ao colar o **link**, sobrava `#JANJA-…`. O `#` impedia a remoção do prefixo, e a chave virava `JANJAABCD…`.
- Resultado: o usuário entrava, sem nenhum erro, numa sala vazia e diferente.

## Correção feita (sem commit)
- `renderer/app.js` → `parseCode` agora aceita código puro ou link inteiro: corta em `/ # ? =`, limpa e só então remove o prefixo `JANJA`/`TOCA`.
- Testada com node: código, link https, link `janjahaters://`, minúsculas e chave crua. Todos dão a chave certa.

## Pendências / outras causas possíveis
1. **Código trocado:** depois de "Trocar o código" (`rekeyGroup`), os convites antigos levam a uma sala morta.
2. **Ninguém online:** é P2P, então o novato só recebe canais e mensagens se algum membro estiver online.
3. **Convite perdido na inicialização:** em `app.js` perto da linha 10411, se `R.key` existe mas `me.name` está vazio, o código do convite é descartado.
4. **Build de dev:** o protocolo `janjahaters://` só é registrado quando o app está empacotado (`main.js:318`).
5. **Falta fazer:** commit, push e gerar nova versão, se o usuário aprovar.

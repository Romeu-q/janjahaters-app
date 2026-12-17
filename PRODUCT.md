# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Electron no Windows e o mesmo renderer empacotado com Capacitor no Android; as duas são web por dentro.)

## Users

Um grupo fechado de amigos, brasileiros, que usa o app todo dia. No PC, a call fica aberta enquanto jogam: o app
quase sempre está em segundo plano, atrás do jogo, e é olhado de relance (quem está falando, quem entrou, quem está
mudo). No celular, entram na call e assistem às streams. Nas sessões de RPG, o app vira a mesa do grupo.

## Product Purpose

Substituir o Discord para esse grupo: call de voz, stream de tela, música do YouTube Music ouvida junto (DJ),
soundboard, chat e RPG de mesa, sem depender de servidor de terceiros. Dá certo quando o grupo passa a noite inteira
nele sem sentir falta de nada e sem precisar aprender onde ficam as coisas.

## Positioning

É do grupo e só do grupo: os PCs se conectam direto (WebRTC, P2P) e só entra quem tem o código de convite
`JANJA-…`. Por isso dá para ter coisas que um produto de massa não tem: DJ de música junto, soundboard, RPG de mesa,
cutucar, aperte para falar com o jogo em foco, e personalização à vontade de cada um.

## Operating Context

- Call aberta horas a fio, por cima de jogos em tela cheia; atalhos globais (aperte para falar, cutucar).
- Stream de tela com o som do programa (captura nativa `bin/janja-sysaudio.exe`), assistida no PC e no celular.
- Música compartilhada pelo DJ (fila do YouTube Music), soundboard e sons de entrar/sair.
- Sessões de RPG com mapa, fichas e dados.
- Atualização automática pelo GitHub Releases (repositório privado, só para os amigos).

## Capabilities and Constraints

- Tudo em português do Brasil, inclusive termos (call, stream, canal, servidor, cutucar).
- Layout e posição dos ícones parecidos com os do Discord, de propósito: ninguém deve reaprender onde fica o quê.
- Estilos de aparência escolhidos por cada um: "Nítido" (padrão, inspirado no Linear), "Aventura" (MMO clássico,
  estilo Ragnarok Online, com cursores e mascote do jogo), além de "Bolha" e "Clássico". Temas, fundo, CSS rápido e
  temas importados do BetterDiscord também.
- Stream é recurso central (de janela ou tela inteira, com som), e precisa estar sempre à mão.
- Sem servidor: nada de contas, e-mail ou nuvem; os dados ficam nos PCs.

## Brand Commitments

- Nome: **janjahaters** (sempre em minúsculas). Laranja `#F2762E` como acento da identidade.
- Voz: informal, de amigo para amigo, frases curtas e diretas, sem jargão técnico na interface.
- O estilo Aventura usa arte do Ragnarok Online (cursores e a valquíria); só é aceitável porque o app é privado e
  não é distribuído publicamente.

## Evidence on Hand

- O app real e em uso, com o grupo de verdade (perfis de teste em `JANJA_PROFILE`).
- Arte do Aventura: `renderer/cursors/`, `renderer/mascots/valquiria.png`; sons em `renderer/sfx/`.
- Não há depoimentos, números de uso ou métricas: não inventar.

## Product Principles

1. **Do jeito que o grupo já sabe usar.** Ícones e lugares como no Discord; novidade não pode esconder o básico.
2. **Feito para o relance.** Quem está na call, quem fala, quem está mudo e quem está em stream se lê em um segundo,
   com o jogo na frente.
3. **Os recursos do grupo em primeiro plano.** Stream, DJ, soundboard e RPG não são extras escondidos em menu.
4. **Cada um deixa do seu jeito.** Personalização é parte do produto, e todo estilo precisa funcionar inteiro.
5. **Privado de verdade.** Nada que sugira conta, nuvem ou público; só quem tem o convite entra.

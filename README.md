# Rabisco

Um caderno de desenho partilhado. Abres, tens um ID, desenhas — e nada se perde.

## A aplicação

`site/index.html` é a app inteira: um único ficheiro, sem servidor e sem contas.

- **Tudo fica no dispositivo.** Amigos, telas e galeria vivem no `localStorage`
  (`rabisco.v3`). Fechar o browser, ficar sem rede ou voltar dias depois não apaga nada.
- **O nome é a única coisa a escolher.** O ID de 8 caracteres nasce sozinho e não muda;
  é o que dás aos amigos para desenharem contigo.
- **Galeria** dos desenhos guardados, com quem desenhou e quando, e download directo para
  a galeria de fotos do telemóvel (no iPhone abre a folha de partilha → Guardar imagem).
- **Desenhar com amigos** por ligação directa entre telemóveis (WebRTC via PeerJS, só com
  servidores STUN/TURN públicos). Sem contas e sem servidor nosso: as duas pessoas têm de
  ter a app aberta ao mesmo tempo. Se a rede bloquear a ligação, a partilha da tela por
  ficheiro `.rabisco` funciona sempre.
- **Cópia de segurança:** exportar e importar tudo num `.json`.

## Publicar

`site/` é estático: qualquer alojamento serve, basta apontar para `site/index.html`.
Para experimentar localmente:

```bash
cd site && python3 -m http.server 8000   # http://localhost:8000
```

## Versão anterior

`server.js` e `public/` são a versão com servidor e API (Node, sem dependências). Ficam
como referência; a app publicada não precisa deles. O ramo `native-app` tem o invólucro
Capacitor (Android/iOS) dessa mesma versão.

/* =========================================================
   TESTEMUNHOS — lista de reserva da página Testemunhos.
   O normal é os vídeos entrarem SOZINHOS, como na aba Mensagens (api/testemunhos.js):
     • a playlist da igreja no YouTube (variável TESTEMUNHOS_PLAYLIST na Vercel); ou
     • sem playlist, os vídeos dos canais dos pastores com “testemunho” ou “depoimento” no título.
   Esta lista só aparece quando nada disso responde — e serve também para testemunhos
   que não estão no YouTube.

   Para adicionar um à mão, copie uma linha e troque:
     id    = código do vídeo (o que vem depois de watch?v= no endereço do YouTube)
     nome  = quem dá o testemunho (pode deixar "")
     data  = AAAA-MM-DD (pode deixar "")
   ========================================================= */
window.TESTEMUNHOS = {
  videos: [
    // { id: "XXXXXXXXXXX", titulo: "Título do testemunho", nome: "Nome", data: "2026-11-30" },
  ]
};

/* =========================================================
   TESTEMUNHOS NO INSTAGRAM (reels do Pr. Diego)
   O Instagram não deixa ler os destaques nem os reels automaticamente — esta lista é
   mantida à mão e é curtinha: um item por testemunho.
     code   = o pedaço do endereço: instagram.com/reel/<CODE>/
     data   = AAAA-MM-DD
     titulo = (opcional) como aparece na lista; sem ele fica “Testemunho no culto”
     semPlayer = (opcional) true = mostra o cartão “Ver no Instagram” em vez do player
                 (para posts que não tocam dentro do Instagram incorporado)
   O clique abre o reel DENTRO do site (o Instagram só é chamado nesse momento) e o
   rodapé da janela tem “Abrir no Instagram”. Para tirar um, apague a linha.
   ========================================================= */
window.TESTEMUNHOS.instagram = [
  { code: "DceAjEXxlq9", data: "2026-08-25" },
  { code: "Dbvh9N7xCp7", data: "2026-08-07" },
  { code: "DbgouY_pHXX", data: "2026-08-01" },
  { code: "Da5egx6xyrQ", data: "2026-07-17" },
  { code: "DavHFJCxn-_", data: "2026-07-13" },
  { code: "DafophcR4Ic", data: "2026-07-07", semPlayer: true },   // o player do Instagram não toca este post → cartão “Ver no Instagram”
  { code: "DZnICbMRl4v", data: "2026-06-15" }
];

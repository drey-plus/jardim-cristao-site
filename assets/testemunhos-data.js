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

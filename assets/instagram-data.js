/* =========================================================
   INSTAGRAM — lista de reserva da aba Mensagens.

   O normal é os vídeos entrarem SOZINHOS, pelo programa api/instagram.js
   (ele lê os perfis pela API oficial da Meta). Esta lista só aparece
   enquanto o Instagram não estiver conectado na Vercel, ou quando a
   API não responder — e serve também para fixar um vídeo que a
   automação não alcança.

   Para adicionar um à mão, copie uma linha e troque:
     code   = o pedaço do endereço: instagram.com/reel/<CODE>/
     data   = AAAA-MM-DD (pode deixar "")
     titulo = como aparece embaixo do cartão
     capa   = (opcional) foto do cartão; sem ela, entra a foto do pastor
   ========================================================= */
window.INSTAGRAM = {
  pastor: [
    // { code: "XXXXXXXXXXX", data: "2026-11-30", titulo: "Deus vai à sua frente", capa: "assets/videos/XXXXXXXXXXX.jpg" },
  ],
  pastora: [
    // { code: "XXXXXXXXXXX", data: "2026-11-30", titulo: "Deus está fazendo coisa nova" },
  ]
};

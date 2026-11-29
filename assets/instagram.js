/* Aba Mensagens: os vídeos do Instagram de cada pastor.

   Primeiro mostra a lista de reserva (assets/instagram-data.js). No site
   publicado, o programa /api/instagram (api/instagram.js) traz os vídeos
   deste momento pela API oficial da Meta e os cartões são trocados sozinhos.

   Cada cartão abre o vídeo no Instagram, em uma aba nova — nada de
   programa de terceiros rodando dentro do site.
   ------------------------------------------------------------------ */
(function () {
  var doc = document;
  var alvos = doc.querySelectorAll("[data-insta]");
  if (!alvos.length) return;

  var reserva = window.INSTAGRAM || {};
  var FOTO = { pastor: "assets/fotos/pastor-diego-p.jpg", pastora: "assets/fotos/pastora-carolina-p.jpg" };
  var NOME = { pastor: "Pr. Diego Cotrim", pastora: "Pra. Carolina Cotrim" };
  var USUARIO = { pastor: "pastordiegocotrim", pastora: "carolinagcotrim" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function dataCurta(iso) {
    if (!/^\d{4}-\d\d-\d\d$/.test(iso || "")) return "";
    try { return new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" }); }
    catch (erro) { return ""; }
  }
  function linkDoReel(item) {
    if (/^https:\/\/www\.instagram\.com\//.test(item.link || "")) return item.link;
    var code = String(item.code || "").trim();
    return /^[A-Za-z0-9_-]{5,20}$/.test(code) ? "https://www.instagram.com/reel/" + code + "/" : "";
  }
  function cartao(item, quem) {
    var link = linkDoReel(item);
    if (!link) return "";
    var capa = item.capa && /^(https:\/\/|assets\/)/.test(item.capa) ? item.capa : FOTO[quem];
    var quando = dataCurta(item.data);
    return '<a class="v-short" href="' + esc(link) + '" target="_blank" rel="noopener">' +
      '<img src="' + esc(capa) + '" alt="" width="270" height="480" loading="lazy">' +
      '<span>' + esc(item.titulo || "Publicação no Instagram") +
      (quando ? "<small>" + esc(quando) + "</small>" : "") + "</span></a>";
  }
  function cartaoDoPerfil(quem) {
    return '<a class="v-short v-short--perfil" href="https://www.instagram.com/' + USUARIO[quem] + '/" target="_blank" rel="noopener">' +
      "<span>Ver os vídeos no Instagram<small>@" + USUARIO[quem] + "</small></span></a>";
  }
  function limpa(lista) {
    return (lista || []).filter(function (item) { return item && linkDoReel(item); });
  }
  function desenhar(alvo, lista, quem) {
    var n = parseInt(alvo.getAttribute("data-n") || "0", 10) || lista.length;
    var html = limpa(lista).slice(0, n).map(function (item) { return cartao(item, quem); }).filter(Boolean).join("");
    if (!html) html = cartaoDoPerfil(quem);
    if (alvo.__insta === html) return;
    alvo.innerHTML = html;
    alvo.__insta = html;
  }

  for (var i = 0; i < alvos.length; i++) desenhar(alvos[i], reserva[alvos[i].getAttribute("data-insta")], alvos[i].getAttribute("data-insta"));

  /* No site publicado: confere com o Instagram agora. Se o programa não
     responder (ou ainda não estiver conectado), fica a lista de reserva. */
  if (typeof window.fetch !== "function") return;
  if (window.__JC_ESTATICO || window.__JC_ARQUIVO_UNICO) return;   /* cópia de arquivo único: usa só a lista de reserva */
  var pedido = window.fetch("api/instagram", { headers: { Accept: "application/json" }, credentials: "same-origin" })
    .then(function (resposta) { return resposta.ok ? resposta.json() : null; })
    .then(function (dados) {
      if (!dados) return;
      for (var j = 0; j < alvos.length; j++) {
        var quem = alvos[j].getAttribute("data-insta");
        var lista = limpa(dados[quem] && dados[quem].reels);
        if (lista.length) desenhar(alvos[j], lista, quem);
      }
      if (dados.geradoEm) doc.documentElement.setAttribute("data-insta-em", dados.geradoEm);
      if (dados.avisos && dados.avisos.length) console.info("[Instagram]", dados.avisos.join(" · "));
    })
    ["catch"](function () { /* sem internet ou sem API: segue a lista de reserva */ });
  return pedido;
})();

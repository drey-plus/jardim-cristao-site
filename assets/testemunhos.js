/* Página Testemunhos: desenha os cartões de vídeo — igual à aba Mensagens.
   Primeiro mostra a lista de reserva (assets/testemunhos-data.js); no site publicado troca
   pelos vídeos que /api/testemunhos trouxer: a playlist da igreja, ou os vídeos dos canais
   dos pastores com “testemunho”/“depoimento” no título. O clique abre o vídeo dentro do site
   (quem cuida disso é o app.js, por causa do data-videos na página). */
(function () {
  var doc = document, alvo = doc.getElementById("lista-testemunhos");
  if (!alvo) return;
  var reserva = (window.TESTEMUNHOS && window.TESTEMUNHOS.videos) || [];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function data(iso) {
    if (!/^\d{4}-\d\d-\d\d$/.test(iso || "")) return "";
    try { return new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; }
  }
  function titulo(t) {   /* título TODO EM MAIÚSCULAS vira frase normal */
    t = String(t).replace(/\s+/g, " ").trim();
    return t === t.toUpperCase() && /[A-ZÀ-Ý]/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t;
  }
  function capa(id) {   /* a capa vem pelo próprio site (/_vercel/image); se não carregar, some só a imagem */
    return "/_vercel/image?url=" + encodeURIComponent("https://i.ytimg.com/vi/" + id + "/hqdefault.jpg") + "&w=480&q=75";
  }
  function cartao(v) {
    var meta = [v.nome ? esc(v.nome) : "", data(v.data)].filter(Boolean).join('<span class="ponto"></span>');
    return '<a class="v-card" href="https://www.youtube.com/watch?v=' + encodeURIComponent(v.id) + '" target="_blank" rel="noopener">' +
      '<span class="v-thumb"><img src="' + esc(capa(v.id)) + '" alt="" width="480" height="270" loading="lazy">' +
      '<span class="v-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6 L18.5 12 L8.5 18 Z" fill="currentColor"/></svg></span></span>' +
      '<span class="v-body"><h3>' + esc(titulo(v.titulo)) + '</h3><span class="v-meta">' + meta + "</span></span></a>";
  }
  function desenhar(lista) {
    var ok = (lista || []).filter(function (v) { return v && /^[A-Za-z0-9_-]{11}$/.test(String(v.id)) && v.titulo; });
    if (!ok.length) return false;
    alvo.className = "t-grade";
    alvo.innerHTML = ok.map(cartao).join("");
    return true;
  }
  doc.addEventListener("error", function (ev) { if (ev.target && ev.target.nodeName === "IMG" && alvo.contains(ev.target)) ev.target.style.visibility = "hidden"; }, true);
  desenhar(reserva);
  if (window.__JC_ARQUIVO_UNICO || !/^https?:$/.test(String(location.protocol)) || typeof fetch !== "function") return;
  fetch("api/testemunhos").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (d && d.videos && d.videos.length) desenhar(d.videos);
  }).catch(function () {});
})();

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
    var foto = v.imagem ? esc(v.imagem) : esc(capa(v.id));
    var selo = v.exemplo ? '<span class="v-exemplo">exemplo</span>' : "";
    var dentro = '<span class="v-thumb"><img src="' + foto + '" alt="" width="480" height="270" loading="lazy">' + selo +
      '<span class="v-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6 L18.5 12 L8.5 18 Z" fill="currentColor"/></svg></span></span>' +
      '<span class="v-body"><h3>' + esc(titulo(v.titulo)) + '</h3><span class="v-meta">' + meta + "</span></span>";
    /* Na prévia os cartões são exemplos: não são links (não abrem vídeo nenhum) */
    return v.exemplo
      ? '<div class="v-card v-card--exemplo">' + dentro + "</div>"
      : '<a class="v-card" href="https://www.youtube.com/watch?v=' + encodeURIComponent(v.id) + '" target="_blank" rel="noopener">' + dentro + "</a>";
  }
  function desenhar(lista) {
    var ok = (lista || []).filter(function (v) {
      if (!v || !v.titulo) return false;
      return v.exemplo ? !!v.imagem : /^[A-Za-z0-9_-]{11}$/.test(String(v.id));
    });
    if (!ok.length) return false;
    alvo.className = "t-grade";
    alvo.innerHTML = ok.map(cartao).join("");
    return true;
  }
  doc.addEventListener("error", function (ev) { if (ev.target && ev.target.nodeName === "IMG" && alvo.contains(ev.target)) ev.target.style.visibility = "hidden"; }, true);

  /* =========================================================
     PRÉVIA DO VISUAL (para aprovar antes de existir vídeo)
     Abra a página com ?previa=1 no endereço — por exemplo:
       testemunhos.html?previa=1
     Aparecem cartões de EXEMPLO, com uma faixa avisando. Sem esse “?previa=1”,
     nada disto aparece: a página continua só com os vídeos de verdade.
     ========================================================= */
  var EXEMPLOS = [
    { exemplo: true, titulo: "Deus restaurou o meu casamento", data: "2026-11-08", imagem: "assets/fotos/altar-900.jpg" },
    { exemplo: true, titulo: "Encontrei uma família na igreja", data: "2026-10-25", imagem: "assets/fotos/pastora-carolina.jpg" },
    { exemplo: true, titulo: "Aprendi a confiar em Deus nas dificuldades", data: "2026-10-11", imagem: "assets/fotos/pastor-diego.jpg" },
    { exemplo: true, titulo: "Voltei a ter esperança", data: "2026-09-27", imagem: "assets/fotos/altar.jpg" },
    { exemplo: true, titulo: "Deus mudou a história da minha família", data: "2026-09-13", imagem: "assets/fotos/pastora-carolina-p.jpg" },
    { exemplo: true, titulo: "O melhor lugar para recomeçar", data: "2026-08-30", imagem: "assets/fotos/pastor-diego-p.jpg" }
  ];
  function previaLigada() { return /(?:^|[?&])previa=1(?:&|$)/.test(String(location.search || "")); }
  function faixaPrevia() {
    var aviso = doc.createElement("p");
    aviso.className = "previa-aviso";
    aviso.innerHTML = "<strong>Prévia do visual:</strong> os cartões abaixo são <strong>exemplos</strong> e aparecem só com " +
      "<code>?previa=1</code> no endereço. No site publicado eles vêm sozinhos do YouTube — e abrem o vídeo aqui dentro.";
    alvo.parentNode.insertBefore(aviso, alvo);
    var meta = doc.createElement("meta");
    meta.setAttribute("name", "robots");
    meta.setAttribute("content", "noindex");
    doc.head.appendChild(meta);
    doc.title = "Prévia — " + doc.title;
  }

  if (previaLigada()) {
    faixaPrevia();
    desenhar(EXEMPLOS);
    return;
  }

  /* ── Testemunhos no Instagram (reels) ──
     Cada reel aparece com o player do Instagram no próprio trilho: a pessoa dá play na que quiser.
     A lista fica em assets/testemunhos-data.js → TESTEMUNHOS.instagram.
     O quadro é montado com 430 px de largura (a largura que o Instagram espera) e encolhido com
     transform para caber no cartão — assim o player aparece inteiro, com o botão de play. */
  var caixaInsta = doc.getElementById("lista-insta");
  if (caixaInsta) {
    var LARGURA = 430;
    function icone(nome) {
      var I = window.JC_ICONS || {};
      return '<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24">' + (I[nome] || "") + "</svg></span>";
    }
    var reels = ((window.TESTEMUNHOS && window.TESTEMUNHOS.instagram) || [])
      .filter(function (v) { return v && /^[A-Za-z0-9_-]{6,20}$/.test(String(v.code)); });
    if (reels.length) {
      caixaInsta.innerHTML = reels.map(function (v) {
        var link = "https://www.instagram.com/reel/" + encodeURIComponent(v.code) + "/";
        var quando = data(v.data);
        var titulo = v.titulo || "Testemunho no culto";
        var base = '<div class="t-insta-base"><strong>' + esc(titulo) + "</strong>" +
          '<span class="t-insta-meta">Instagram' + (quando ? '<span class="ponto"></span>' + esc(quando) : "") + "</span>" +
          '<a href="' + link + '" target="_blank" rel="noopener">Abrir no Instagram</a></div>';
        /* semPlayer: alguns posts não tocam no player do Instagram (foto com áudio, restrição da
           própria Meta). Nesses, o cartão vira um convite para ver no Instagram, em vez de um
           player que não responde. */
        if (v.semPlayer) {
          return '<article class="t-insta-card">' +
            '<a class="t-insta-quadro t-insta-quadro--link" href="' + link + '" target="_blank" rel="noopener">' +
              '<span class="t-insta-selo">' + icone("instagram") + "</span>" +
              "<strong>" + esc(titulo) + "</strong>" +
              '<span class="t-insta-abrir">Ver no Instagram</span></a>' + base + "</article>";
        }
        return '<article class="t-insta-card">' +
          '<div class="t-insta-quadro">' +
            '<iframe src="' + link + 'embed/?cr=1&v=14&wp=' + LARGURA + '" title="' + esc(titulo) + ' (Instagram)" ' +
              'loading="lazy" scrolling="no" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
              'allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
          "</div>" + base + "</article>";
      }).join("");
    } else {
      caixaInsta.outerHTML = "";
    }
  }

  desenhar(reserva);
  if (window.__JC_ARQUIVO_UNICO || !/^https?:$/.test(String(location.protocol)) || typeof fetch !== "function") return;
  fetch("api/testemunhos").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (d && d.videos && d.videos.length) desenhar(d.videos);
  }).catch(function () {});
})();

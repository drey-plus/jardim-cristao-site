/* =========================================================
   app.js — funcionamento do site (igual em todas as páginas)
   Monta o cabeçalho e o rodapé, desenha os ícones, calcula o
   próximo culto, troca o versículo do dia, move o carrossel,
   mostra os vídeos e cuida dos botões de copiar e do formulário.

   Para mudar textos NÃO é preciso editar este arquivo:
   use assets/site-data.js e as páginas .html.
   ========================================================= */
(function () {
  "use strict";

  var D = window.SITE_DATA || {};
  var V = window.SITE_VIDEOS || {};
  var doc = document;
  var raiz = doc.documentElement;
  /* “Modo estático”: usado pelas ferramentas que montam o arquivo único. Nele o site não
     liga relógios nem escreve nada que dependa do dia e da hora. */
  var ESTATICO = !!window.__JC_ESTATICO;
  var poucoMovimento = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  if (!/(^|\s)js(\s|$)/.test(raiz.className)) raiz.className += " js";

  function cada(lista, fn) { for (var i = 0; i < lista.length; i++) fn(lista[i], i); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function get(caminho) {
    var atual = D, partes = (caminho || "").split(".");
    for (var i = 0; i < partes.length; i++) {
      if (atual == null) return undefined;
      atual = atual[partes[i]];
    }
    return atual;
  }

  /* ---------- Ícones (desenhos em SVG) ---------- */
  var ICONS = {
    home: '<path d="M4 11.4 L12 4.6 L20 11.4"/><path d="M6.2 9.8 V19.4 H17.8 V9.8"/><path d="M10 19.4 v-5 h4 v5"/>',
    igreja: '<path d="M12 2.8 v4.4 M10.2 4.6 h3.6"/><path d="M12 7.2 L17 11 V20 H7 V11 Z"/><path d="M7 14 L3.4 16.2 V20 H7 M17 14 l3.6 2.2 V20 H17"/><path d="M10.6 20 v-3.3 a1.4 1.4 0 0 1 2.8 0 V20"/>',
    play: '<circle cx="12" cy="12" r="8.8"/><path d="M10.2 8.6 L15.4 12 L10.2 15.4 Z"/>',
    tocar: '<path d="M8.5 6 L18.5 12 L8.5 18 Z"/>',
    pausa: '<path d="M9 6 V18 M15 6 V18"/>',
    users: '<circle cx="9" cy="8.6" r="3.4"/><path d="M3.4 19.4 c.6-3.1 2.9-4.9 5.6-4.9 s5 1.8 5.6 4.9"/><circle cx="17" cy="9.6" r="2.5"/><path d="M16.2 14.6 c2 .4 3.6 1.9 4.1 4.3"/>',
    calendar: '<rect x="3.6" y="5.4" width="16.8" height="15" rx="2.6"/><path d="M3.6 10 H20.4 M8 3.4 V7 M16 3.4 V7"/>',
    oferta: '<path d="M12 12.6 C8.7 10.4 7.1 8.5 7.1 6.6 c0-1.6 1.2-2.8 2.6-2.8 .9 0 1.7.5 2.3 1.4 .6-.9 1.4-1.4 2.3-1.4 1.4 0 2.6 1.2 2.6 2.8 0 1.9-1.6 3.8-4.9 6 Z"/><path d="M3.4 13.6 c.9 4 4.2 6.8 8.6 6.8 s7.7-2.8 8.6-6.8"/>',
    chat: '<path d="M4.5 6.8 a2.3 2.3 0 0 1 2.3-2.3 h10.4 a2.3 2.3 0 0 1 2.3 2.3 v6.9 a2.3 2.3 0 0 1-2.3 2.3 H11 l-4.4 3.5 V16 a2.3 2.3 0 0 1-2.1-2.3 Z"/><path d="M8.5 9.2 h7 M8.5 12 h4.5"/>',
    pin: '<path d="M12 21.2 S5.3 14.6 5.3 9.9 a6.7 6.7 0 0 1 13.4 0 c0 4.7-6.7 11.3-6.7 11.3 Z"/><circle cx="12" cy="9.8" r="2.5"/>',
    rota: '<path d="M12 3.2 L20.8 12 L12 20.8 L3.2 12 Z"/><path d="M9 14.6 V12.2 a1.6 1.6 0 0 1 1.6-1.6 H15 M13 8.4 l2.2 2.2 -2.2 2.2"/>',
    hands: '<path d="M7 13.5 V5.6 a1.6 1.6 0 0 1 3.2 0 V12 M10.2 11.5 V4.4 a1.6 1.6 0 0 1 3.2 0 v7.1 M13.4 12 V6.4 a1.6 1.6 0 0 1 3.2 0 V14 c0 3.8-2.4 6.4-6 6.4-3 0-4.8-1.6-6.3-4.4 l-.9-1.7 a1.5 1.5 0 0 1 2.4-1.7 Z"/>',
    heart: '<path d="M12 20.4 C6.2 16.5 3.4 13.3 3.4 9.8 c0-2.7 2-4.7 4.4-4.7 1.6 0 3 .8 4.2 2.3 1.2-1.5 2.6-2.3 4.2-2.3 2.4 0 4.4 2 4.4 4.7 0 3.5-2.8 6.7-8.6 10.6 Z"/>',
    book: '<path d="M4 5.2 c2.6-1.1 5.3-1.1 8 0 v13.6 c-2.7-1.1-5.4-1.1-8 0 Z M20 5.2 c-2.6-1.1-5.3-1.1-8 0 v13.6 c2.7-1.1 5.4-1.1 8 0 Z"/>',
    clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.4 V12 L15.4 14"/>',
    sun: '<circle cx="12" cy="12" r="4.6"/><path d="M12 3.2 V5.6 M12 18.4 v2.4 M3.2 12 H5.6 M18.4 12 h2.4 M5.8 5.8 l1.7 1.7 M16.5 16.5 l1.7 1.7 M18.2 5.8 l-1.7 1.7 M7.5 16.5 l-1.7 1.7"/>',
    lua: '<path d="M19.2 14.2 A8 8 0 1 1 9.8 4.8 a6.4 6.4 0 0 0 9.4 9.4 Z"/>',
    sprout: '<path d="M12 21 V11 M12 11 C12 6.5 8.8 3.5 4 3.5 c0 4.6 3 7.5 8 7.5 Z M12 12.5 c.4-4 3.2-6.5 8-6.5 0 4-2.9 6.6-8 6.5 Z"/>',
    shield: '<path d="M12 3.2 L19 6 v5.4 c0 4.6-3 7.9-7 9.4-4-1.5-7-4.8-7-9.4 V6 Z"/><path d="M8.8 12 l2.2 2.2 4.2-4.6"/>',
    music: '<path d="M9.4 17.6 V6.4 L19 4.6 v11.2"/><circle cx="6.7" cy="18.1" r="2.7"/><circle cx="16.3" cy="16.3" r="2.7"/>',
    celular: '<rect x="7" y="2.8" width="10" height="18.4" rx="2.4"/><path d="M11 18 h2"/>',
    copia: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5 V6.7 a2.2 2.2 0 0 0-2.2-2.2 H6.7 a2.2 2.2 0 0 0-2.2 2.2 v6.6 a2.2 2.2 0 0 0 2.2 2.2 h1.8"/>',
    check: '<path d="M5 12.5 l4.5 4.5 L19 7.5"/>',
    chama: '<path d="M12 21 c-3.6 0-6.2-2.6-6.2-6 0-2.4 1.3-4.1 2.6-5.6 1.4-1.6 2.6-3.2 2.4-6 3.6 1.9 7.4 5.9 7.4 11.2 0 3.6-2.6 6.4-6.2 6.4 Z"/><path d="M12 21 c-1.5 0-2.6-1.2-2.6-2.7 0-1.4.9-2.4 2.6-4 1.7 1.6 2.6 2.6 2.6 4 0 1.5-1.1 2.7-2.6 2.7 Z"/>',
    estrela: '<path d="M12 3.8 L14.2 9.4 L20.2 9.7 L15.5 13.5 L17.1 19.4 L12 16.1 L6.9 19.4 L8.5 13.5 L3.8 9.7 L9.8 9.4 Z"/>',
    seta: '<path d="M4.5 12 H19 M13 6 l6 6 -6 6"/>',
    esq: '<path d="M14.5 5.5 L8 12 l6.5 6.5"/>',
    dir: '<path d="M9.5 5.5 L16 12 l-6.5 6.5"/>',
    arrow: '<path d="M6 18 L18 6 M9.2 6 H18 v8.8"/>',
    menu: '<path d="M4 7.5 H20 M4 12 H20 M4 16.5 H20"/>',
    close: '<path d="M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5"/>',
    phone: '<path d="M5.5 4.5 L9 4.5 L10.4 8.4 L8.4 10 c.9 2.1 2.5 3.7 4.6 4.6 l1.6-2 3.9 1.4 v3.5 c0 1-.8 1.8-1.8 1.7 C10.4 18.7 5.3 13.6 3.8 6.3 3.7 5.3 4.5 4.5 5.5 4.5 Z"/>',
    mail: '<rect x="3.2" y="5.5" width="17.6" height="13" rx="2.6"/><path d="M4.5 7.5 L12 13 L19.5 7.5"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5.2"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/>',
    youtube: '<rect x="2.4" y="5.2" width="19.2" height="13.6" rx="4.4"/><path d="M10 9.2 L15 12 L10 14.8 Z" fill="currentColor" stroke="none"/>',
    redes: '<circle cx="18" cy="5" r="2.8"/><circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="19" r="2.8"/><path d="M8.5 10.6 L15.5 6.4 M8.5 13.4 L15.5 17.6"/>',
    tiktok: '<path d="M14.2 3.5 c.4 2.6 1.9 4.2 4.6 4.5 v2.7 c-1.7.1-3.2-.4-4.6-1.4 v5.7 c0 5.5-6 7.6-8.8 4.2 c-1.9-2.3-1.3-6.3 2.9-7.3 c.6-.15 1.3-.2 1.9-.15 v2.85 c-.3-.1-.65-.15-1-.1 c-1.55.3-2.2 2.25-1.15 3.35 c1 1.1 3.15.65 3.15-1.2 V3.5 Z"/>',
    whatsapp: '<path d="M12 21.5 c-1.75 0-3.4-.5-4.85-1.45L3.2 21.2l1.18-3.8A9 9 0 1 1 12 21.5Z"/><path d="M9.1 8.2 c-.35.7-.55 2.2 1 4 c1.55 1.85 3.15 2.3 3.9 2.35 c.6 0 1.25-.65 1.4-1.2 c.08-.3-.05-.5-.3-.65 l-1.3-.65 c-.3-.15-.55.1-.75.32 c-.2.2-.35.25-.55.12 c-.55-.35-1-.8-1.4-1.45 c-.15-.25-.05-.4.1-.6 c.15-.18.25-.42.12-.68 l-.6-1.4 c-.13-.3-.4-.4-.68-.28 c-.4.18-.78.55-.94 1.15 Z" fill="currentColor" stroke="none"/>'
  };
  function svg(nome) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[nome] || "") + "</svg>"; }
  function icon(nome, extra) { return '<span class="ic' + (extra ? " " + extra : "") + '" aria-hidden="true">' + svg(nome) + "</span>"; }
  window.JC_ICONS = ICONS;

  /* Nas páginas, <span data-ic="pin"></span> vira o desenho correspondente. */
  function desenharIcones(raizBusca) {
    cada((raizBusca || doc).querySelectorAll("[data-ic]"), function (el) {
      if (!/(^|\s)ic(\s|$)/.test(el.className)) el.className = (el.className ? el.className + " " : "") + "ic";
      el.setAttribute("aria-hidden", "true");
      el.innerHTML = svg(el.getAttribute("data-ic"));
    });
  }

  var waUrl = get("contato.whatsappUrl") || "#";
  function comTexto(url, texto) {
    if (!texto || !url || url === "#") return url;
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "text=" + encodeURIComponent(texto);
  }
  function rede(iconeProcurado) {
    var redes = D.redes || [];
    for (var i = 0; i < redes.length; i++) if (redes[i].icone === iconeProcurado) return redes[i];
    return null;
  }
  var resumoHorarios = get("contato.horarioRodape") || "";

  /* =========================================================
     REDES SOCIAIS — UM ÍCONE POR REDE (topo e rodapé)
     Cada ícone é um botão: abre a lista de perfis daquela rede para a pessoa
     escolher (Igreja, Pr. Diego, Pra. Carolina). Rede com um perfil só vira
     link direto. Os links vêm de assets/site-data.js → redes.
     ========================================================= */
  var gruposRede = {};
  cada(D.redes || [], function (r) {
    if (!r || !r.url) return;
    if (!gruposRede[r.icone]) gruposRede[r.icone] = [];
    gruposRede[r.icone].push(r);
  });
  function rotuloRede(nome) {
    if (/da igreja/i.test(nome || "")) return "Igreja Jardim Cristão";
    return String(nome || "").replace(/^(YouTube|Instagram|TikTok)\s*[—–-]\s*/i, "")
      .replace(/^Pastora\s+/i, "Pra. ").replace(/^Pastor\s+/i, "Pr. ").trim();
  }
  /* onde = "topo" (barra azul), "rodape" (rodapé, lista abre para cima)
     ou "cartao" (dentro de um cartão, como no Contato) */
  function botaoRede(icone, titulo, onde) {
    var lista = gruposRede[icone] || [];
    var rodape = onde === "rodape";
    var cartao = onde === "cartao";
    var classeBotao = rodape ? "f-rede" : (cartao ? "c-rede" : "top-rede");
    var id = (rodape ? "f-rede-" : cartao ? "c-rede-" : "rede-") + icone;
    if (!lista.length) return "";
    if (lista.length === 1) {                 /* só um perfil: vai direto */
      return '<a class="' + classeBotao + '" href="' + esc(lista[0].url) + '" target="_blank" rel="noopener" aria-label="' + esc(lista[0].nome) + ' (abre em nova aba)">' + icon(icone) + "</a>";
    }
    var itens = lista.map(function (r) {
      return '<a role="menuitem" href="' + esc(r.url) + '" target="_blank" rel="noopener">' + icon(icone) + "<span>" + esc(rotuloRede(r.nome)) + "</span></a>";
    }).join("");
    return '<div class="rede-menu ' + classeBotao + '-menu">' +
      '<button class="' + classeBotao + '" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="' + id + '" aria-label="' + esc(titulo) + ' — escolha o perfil (abre a lista)">' + icon(icone) + "</button>" +
      '<div class="rede-lista' + (rodape ? " rede-lista--cima" : "") + '" id="' + id + '" role="menu" aria-label="' + esc(titulo) + ' — escolha o perfil" hidden>' + itens + "</div>" +
      "</div>";
  }

  /* Listas das redes (topo e rodapé): uma aberta por vez; fecha ao escolher um
     perfil, no clique fora e com Esc (o foco volta para o ícone). */
  var menusRede = [];
  function ligarMenusRede(raiz) {
    if (!raiz) return;
    cada(raiz.querySelectorAll(".rede-menu"), function (caixa) {
      var botao = caixa.querySelector("button"), lista = caixa.querySelector(".rede-lista");
      if (!botao || !lista) return;
      menusRede.push({ botao: botao, lista: lista });
      botao.addEventListener("click", function () {
        var abrir = lista.hidden;
        fecharMenusRede(null);
        lista.hidden = !abrir;
        botao.setAttribute("aria-expanded", abrir ? "true" : "false");
        if (abrir) {
          var primeiro = lista.querySelector("a");
          if (primeiro) primeiro.focus();
        }
      });
      cada(lista.querySelectorAll("a"), function (a) {
        a.addEventListener("click", function () { fecharMenusRede(null); });
      });
    });
  }
  function fecharMenusRede(menos) {
    cada(menusRede, function (m) {
      if (m === menos) return;
      m.lista.hidden = true;
      m.botao.setAttribute("aria-expanded", "false");
    });
  }
  doc.addEventListener("click", function (e) {
    var alvo = e.target;
    if (!alvo || !alvo.closest || !alvo.closest(".rede-menu")) fecharMenusRede(null);
  });
  doc.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var aberto = null;
    cada(menusRede, function (m) { if (!m.lista.hidden) aberto = m; });
    if (!aberto) return;
    fecharMenusRede(null);
    aberto.botao.focus();
  });

  /* Redes dentro de um cartão (página Contato): um botão por rede — clicar mostra
     os perfis daquela rede, para a pessoa escolher. Os dados vêm de site-data.js → redes. */
  var caixaRedesCartao = doc.querySelector("[data-redes-cartao]");
  if (caixaRedesCartao) {
    var nomesDasRedes = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" };
    caixaRedesCartao.innerHTML = ["instagram", "youtube", "tiktok"].map(function (ic) {
      var bloco = botaoRede(ic, nomesDasRedes[ic], "cartao");
      return bloco ? '<div class="c-rede-item">' + bloco + '<span class="c-rede-nome">' + nomesDasRedes[ic] + "</span></div>" : "";
    }).join("");
    ligarMenusRede(caixaRedesCartao);
  }

  /* =========================================================
     CABEÇALHO
     ========================================================= */
  var headerEl = doc.getElementById("site-header");
  if (headerEl) {
    var ativo = headerEl.getAttribute("data-active") || "";
    var itens = [{ label: "Início", href: "index.html", key: "home", icone: "home" }].concat(D.nav || []);

    var linksMenu = itens.map(function (n) {
      var atual = !!n.key && n.key === ativo;
      return '<a class="nav-link' + (atual ? " is-active" : "") + '" href="' + esc(n.href) + '"' + (atual ? ' aria-current="page"' : "") + ">" +
        icon(n.icone || "seta") + '<span class="nav-label">' + esc(n.label) + "</span></a>";
    }).join("");
    var linksCelular = itens.map(function (n) {
      var atual = !!n.key && n.key === ativo;
      return '<a class="m-link' + (atual ? " is-active" : "") + '" href="' + esc(n.href) + '">' + icon(n.icone || "seta") + esc(n.label) + "</a>";
    }).join("");

    /* No celular estreito a barra azul mostra só o WhatsApp: os perfis de cada um
       ficam aqui, dentro do menu ☰ (igreja primeiro, depois as pessoas). */
    var ordemRede = { instagram: 1, youtube: 2, tiktok: 3 };
    var redesCelular = (D.redes || []).filter(function (r) { return r && r.url; }).slice()
      .sort(function (a, b) {
        var pa = /da igreja/i.test(a.nome || "") ? 0 : (ordemRede[a.icone] || 9);
        var pb = /da igreja/i.test(b.nome || "") ? 0 : (ordemRede[b.icone] || 9);
        return pa - pb;
      })
      .map(function (r) {
        var curto = rotuloRede(r.nome).replace(/^Igreja Jardim Cristão$/, "Igreja");
        return '<a class="m-rede" href="' + esc(r.url) + '" target="_blank" rel="noopener" aria-label="' + esc(r.nome) + '">' +
          icon(r.icone) + "<span>" + esc(curto) + "</span></a>";
      }).join("");

    var textoWhats = "Olá! Vim pelo site da Igreja Jardim Cristão e gostaria de falar com a igreja.";
    var numeroWhats = get("contato.telefone") || "";
    var redesTopo = botaoRede("instagram", "Instagram", "topo") + botaoRede("youtube", "YouTube", "topo") +
      '<a class="top-rede" href="' + esc(comTexto(waUrl, textoWhats)) + '" target="_blank" rel="noopener"' +
        ' title="WhatsApp da igreja' + (numeroWhats ? ": " + esc(numeroWhats) : "") + '"' +
        ' aria-label="Falar no WhatsApp da igreja' + (numeroWhats ? " (" + esc(numeroWhats) + ")" : "") + ' — abre em nova aba">' + icon("whatsapp") + "</a>";

    headerEl.innerHTML =
      '<a class="skip-link" href="#conteudo">Pular para o conteúdo principal</a>' +
      '<div class="topbar"><div class="container nav-inner">' +
        '<button class="nav-toggle" id="nav-toggle" type="button" aria-expanded="false" aria-controls="mobile-menu" aria-label="Abrir menu de navegação">' + icon("menu") + "</button>" +
        '<a class="brand" href="index.html">' +
          '<img class="brand-mark" src="' + esc(get("marca.logo")) + '" width="720" height="321" alt="' + esc(get("marca.nomeLogo") || get("marca.nome")) + ' — página inicial">' +
        "</a>" +
        '<a class="proximo" href="eventos.html">' + icon("clock") + '<span data-proximo-frase>Cultos: <strong>' + esc(resumoHorarios) + "</strong></span></a>" +
        '<div class="nav-actions">' +
          '<div class="top-social">' + redesTopo + "</div>" +
        "</div>" +
      "</div></div>" +
      '<nav class="nav-links" aria-label="Navegação principal"><div class="container nav-row">' + linksMenu + "</div></nav>" +
      '<div class="mobile-menu" id="mobile-menu" hidden>' + linksCelular +
        '<div class="m-foot">' +
          '<p class="m-titulo">Nossas redes</p>' +
          '<div class="m-redes">' + redesCelular + "</div>" +
          '<a class="btn btn-primary" href="contato.html#visita">Planeje sua visita</a>' +
          '<a class="btn btn-outline-light" href="' + esc(comTexto(waUrl, textoWhats)) + '" target="_blank" rel="noopener">' + icon("whatsapp") + " WhatsApp</a>" +
        "</div>" +
      "</div>";

    ligarMenusRede(headerEl);

    var botaoMenu = doc.getElementById("nav-toggle");
    var menu = doc.getElementById("mobile-menu");
    var abrirMenu = function (aberto) {
      menu.hidden = !aberto;
      if (aberto) doc.body.classList.add("menu-open"); else doc.body.classList.remove("menu-open");
      botaoMenu.setAttribute("aria-expanded", aberto ? "true" : "false");
      botaoMenu.setAttribute("aria-label", aberto ? "Fechar menu de navegação" : "Abrir menu de navegação");
      botaoMenu.innerHTML = aberto ? icon("close") : icon("menu");
    };
    botaoMenu.addEventListener("click", function () { abrirMenu(menu.hidden); });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) { abrirMenu(false); botaoMenu.focus(); }
    });
    /* um link do menu que leva a um trecho da mesma página também fecha o menu */
    menu.addEventListener("click", function (e) {
      var a = e.target;
      while (a && a !== menu && a.nodeName !== "A") a = a.parentNode;
      if (a && a.nodeName === "A") abrirMenu(false);
    });
  }

  /* =========================================================
     RODAPÉ
     ========================================================= */
  var footerEl = doc.getElementById("site-footer");
  if (footerEl) {
    /* Rodapé: um ícone por rede, igual ao topo — clicar abre a lista de perfis.
       TikTok tem um perfil só, então vai direto. */
    var nomeRede = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", whatsapp: "WhatsApp" };
    var redesRodape = ["instagram", "youtube", "tiktok", "whatsapp"].map(function (ic) {
      return botaoRede(ic, nomeRede[ic], "rodape");
    }).join("");
    var paginas = (D.nav || []).filter(function (n) { return !n.atalho; }).map(function (n) {
      return '<li><a href="' + esc(n.href) + '">' + esc(n.label) + "</a></li>" +
        (n.key === "sobre" ? '<li><a href="sobre.html#cremos">Confissão de Fé</a></li>' : "");
    }).join("");
    var e = get("contato.endereco") || {};

    footerEl.innerHTML =
      '<div class="container">' +
        '<div class="footer-grid">' +
          "<div>" +
            '<div class="f-brand"><img src="' + esc(get("marca.logo")) + '" width="720" height="321" alt=""><span class="n">' + esc(get("marca.nome")) + "</span></div>" +
            "<p>" + esc(get("marca.apresentacao")) + "</p>" +
            '<div class="social-row">' + redesRodape + "</div>" +
          "</div>" +
          '<nav aria-label="Páginas do site"><p class="f-title">A igreja</p><ul class="footer-links">' +
            '<li><a href="index.html">Início</a></li>' + paginas +
          "</ul></nav>" +
          '<nav aria-label="Participe"><p class="f-title">Participe</p><ul class="footer-links">' +
            '<li><a href="contato.html#visita">Planeje sua visita</a></li>' +
            '<li><a href="contato.html#oracao">Pedido de oração</a></li>' +
            '<li><a href="dizimos-e-ofertas.html">Dízimos e Ofertas</a></li>' +
            '<li><a href="dizimos-e-ofertas.html#solidario">Jardim Solidário</a></li>' +
            '<li><a href="index.html#app">Site no celular</a></li>' +
          "</ul></nav>" +
          '<div><p class="f-title">Endereço e horários</p><ul class="f-contact">' +
            "<li>" + icon("pin") + "<span>" + esc(e.rua) + "<br>" + esc(e.bairro) + " — " + esc(e.cidadeUf) + "<br>" + esc(e.cep) +
              '<br><a href="' + esc(e.mapsUrl) + '" target="_blank" rel="noopener">Abrir no Google Maps</a></span></li>' +
            "<li>" + icon("phone") + '<span><a href="tel:' + esc(get("contato.telefoneLink")) + '">' + esc(get("contato.telefone")) + "</a><br>Telefone e WhatsApp</span></li>" +
            "<li>" + icon("clock") + "<span>" + esc(resumoHorarios) + '<br><a href="eventos.html">Ver a agenda</a></span></li>' +
          "</ul></div>" +
        "</div>" +
        '<div class="legal-bar"><div class="legal-inner">' +
          "<span>© <span data-year>2026</span> " + esc(get("marca.razaoSocial")) + " — CNPJ " + esc(get("marca.cnpj")) + ". Todos os direitos reservados.</span>" +
          '<span class="legal-links">' +
            '<a href="privacidade.html">Política de Privacidade</a>' +
            '<a href="termos.html">Termos de Uso</a>' +
            '<a href="' + esc(comTexto(waUrl, "Olá! Vim pelo site da Igreja Jardim Cristão.")) + '" target="_blank" rel="noopener">Fale conosco</a>' +
          "</span>" +
        "</div></div>" +
      "</div>";
    ligarMenusRede(footerEl);
  }

  /* =========================================================
     LIGAÇÃO DE DADOS  (data-bind="text|href|src|wa:chave")
     ========================================================= */
  cada(doc.querySelectorAll("[data-bind]"), function (el) {
    var spec = el.getAttribute("data-bind");
    var i = spec.indexOf(":");
    var tipo = i === -1 ? "text" : spec.slice(0, i);
    var valor = get(i === -1 ? spec : spec.slice(i + 1));
    if (valor == null || valor === "") return;
    if (tipo === "text") el.textContent = valor;
    else if (tipo === "href" || tipo === "src") el.setAttribute(tipo, valor);
    else if (tipo === "wa") el.setAttribute("href", comTexto(valor, el.getAttribute("data-wa-text")));
  });

  /* =========================================================
     VÍDEOS
     A cópia guardada no site fica em assets/videos-data.js (gravada por tools/atualizar-videos.py)
     e é o que aparece assim que a página abre. No site publicado na Vercel, a lista é conferida
     de novo a cada visita e os cartões são trocados sozinhos — veja “Vídeos sempre em dia”, logo abaixo.
     ========================================================= */
  var pastor = {}, pastora = {}, videos = [], curtos = [];
  /* Vídeos que a igreja não quer no site, mesmo estando no canal: assets/site-data.js → videosOcultos.
     A lista vale tanto para a cópia guardada quanto para o que chega do api/videos. */
  function ocultos() {
    var dados = window.SITE_DATA || {};
    return (dados.videosOcultos || []).map(function (x) { return String(x); });
  }
  function semOcultos(bloco) {
    var copia = {}, escondidos = ocultos(), ficou = function (v) { return v && escondidos.indexOf(String(v.id)) === -1; };
    if (!bloco || typeof bloco !== "object") return copia;
    for (var campo in bloco) if (Object.prototype.hasOwnProperty.call(bloco, campo)) copia[campo] = bloco[campo];
    if (copia.videos) copia.videos = copia.videos.filter(ficou);
    if (copia.shorts) copia.shorts = copia.shorts.filter(ficou);
    return copia;
  }
  function linkVideo(v) { return "https://www.youtube.com/watch?v=" + encodeURIComponent(v.id); }
  function linkCurto(v) { return "https://www.youtube.com/shorts/" + encodeURIComponent(v.id); }
  function dataCurta(iso) {
    if (!iso) return "";
    try { return new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" }); }
    catch (erro) { return ""; }
  }
  function metaVideo(v, comAutor) {
    var partes = [];
    if (comAutor && pastor.nome) partes.push(esc(pastor.nome));
    if (v.data) partes.push(esc(dataCurta(v.data)));
    return partes.join('<span class="ponto"></span>');
  }
  /* capa de um vídeo: só os vídeos que entraram sozinhos têm “capa de reserva” (usada se a principal não carregar) */
  function capa(v, endereco, largura, altura) {
    return '<img src="' + esc(endereco) + '"' + (v.capaReserva ? ' data-reserva="' + esc(v.capaReserva) + '"' : "") + ' alt="" width="' + largura + '" height="' + altura + '">';
  }
  function cartaoVideo(v, grande) {
    return '<a class="v-card' + (grande ? " v-card--grande" : "") + '" href="' + esc(linkVideo(v)) + '" target="_blank" rel="noopener">' +
      '<span class="v-thumb">' + capa(v, grande && v.capaGrande ? v.capaGrande : v.capa, grande ? 960 : 480, grande ? 540 : 270) +
        '<span class="v-play">' + icon("tocar") + "</span>" + (v.duracao ? '<span class="v-dur">' + esc(v.duracao) + "</span>" : "") + "</span>" +
      '<span class="v-body"><h3>' + esc(v.titulo) + '</h3><span class="v-meta">' + metaVideo(v, true) + "</span>" +
        (grande ? '<span class="v-pe">Assistir no YouTube ' + icon("arrow") + "</span>" : "") + "</span></a>";
  }
  function fatia(el, lista) {
    var de = parseInt(el.getAttribute("data-de") || "0", 10) || 0;
    var n = parseInt(el.getAttribute("data-n") || "0", 10) || lista.length;
    return lista.slice(de, de + n);
  }
  /* Desenha (ou redesenha) todos os blocos de vídeo da página. Só mexe no bloco cujo conteúdo mudou. */
  function desenharVideos(dados) {
    /* tira os vídeos da lista “não mostrar” antes de desenhar (vale para a cópia e para o ao vivo) */
    dados = { pastor: semOcultos(dados && dados.pastor), pastora: semOcultos(dados && dados.pastora) };
    pastor = dados.pastor; pastora = dados.pastora;
    videos = pastor.videos || []; curtos = pastora.shorts || [];
    cada(doc.querySelectorAll("[data-videos]"), function (el) {
      var tipo = el.getAttribute("data-videos"), html = "", destino = "";
      /* guarda o que a página já trazia, para poder voltar a ele se a lista ficar vazia */
      if (!el.hasOwnProperty("__original")) el.__original = el.innerHTML;
      if (tipo === "destaque" && videos[0]) {
        html = cartaoVideo(videos[0], true);
      } else if (tipo === "grade") {
        html = fatia(el, videos).map(function (v) { return cartaoVideo(v, false); }).join("");
      } else if (tipo === "lista") {
        html = fatia(el, videos).map(function (v) {
          return '<a class="v-item" href="' + esc(linkVideo(v)) + '" target="_blank" rel="noopener">' + capa(v, v.capaPequena || v.capa, 224, 126) +
            '<span><span class="quando">' + esc(dataCurta(v.data) || "Mensagem") + '</span><span class="titulo">' + esc(v.titulo) + "</span></span></a>";
        }).join("");
      } else if (tipo === "curtos" || tipo === "curtos-pastor") {
        html = fatia(el, tipo === "curtos" ? curtos : (pastor.shorts || [])).map(function (v) {
          return '<a class="v-short" href="' + esc(linkCurto(v)) + '" target="_blank" rel="noopener">' + capa(v, v.capa, 270, 480) +
            "<span>" + esc(v.titulo) + (v.referencia ? "<small>" + esc(v.referencia) + "</small>" : "") + "</span></a>";
        }).join("");
      } else if (tipo === "tile-pastor" && videos[0]) {
        destino = linkVideo(videos[0]);
        html = capa(videos[0], videos[0].capaGrande || videos[0].capa, 960, 540) + '<span class="tile-play">' + icon("tocar") + "</span>" +
          '<span class="tile-body"><span class="tag">' + esc(pastor.nome || "Mensagem") + '</span><span class="tile-title">Assista à mensagem mais recente</span></span>';
      } else if (tipo === "tile-pastora" && (pastora.shorts || [])[0]) {
        var c = pastora.shorts[0];
        destino = linkCurto(c);
        html = capa(c, c.capaGrande || c.capa, 540, 960) + '<span class="tile-play">' + icon("tocar") + "</span>" +
          '<span class="tile-body"><span class="tag">' + esc(pastora.nome || "Mensagem") + '</span><span class="tile-title">' + esc(c.titulo) + "</span></span>";
      }
      if (!html) {                                     /* lista vazia: volta o que a página trazia, sem deixar vídeo velho */
        if (el.__videos) { el.innerHTML = el.__original; el.__videos = ""; }
        return;
      }
      if (html === el.__videos) return;
      if (destino) el.setAttribute("href", destino);
      el.innerHTML = html;
      el.__videos = html;
    });
    cada(doc.querySelectorAll("[data-video-capa]"), function (img) {
      if (!videos[0]) return;
      var endereco = videos[0].capaGrande || videos[0].capa;
      if (!img.hasAttribute("data-capa-da-pagina")) img.setAttribute("data-capa-da-pagina", img.getAttribute("src") || "");
      if (img.getAttribute("src") === endereco) return;
      if (videos[0].capaReserva) img.setAttribute("data-reserva", videos[0].capaReserva); else img.removeAttribute("data-reserva");
      img.style.visibility = "";
      img.setAttribute("src", endereco);
    });
    cada(doc.querySelectorAll('[data-embed="youtube"]'), function (el) {
      /* a lista “só vídeos” do canal sempre começa pelo mais recente; sem ela, toca o vídeo mais novo que o site conhece */
      /* com vídeos escondidos, a lista do canal não serve: ela sempre começa pelo mais novo, que
         pode ser justamente um dos escondidos. Nesse caso, toca o vídeo mais recente que ficou. */
      var origem = videos.length && ocultos().length ? encodeURIComponent(videos[0].id) + "?"
        : pastor.listaDeVideos ? "videoseries?list=" + encodeURIComponent(pastor.listaDeVideos) + "&"
        : videos[0] ? encodeURIComponent(videos[0].id) + "?" : "";
      if (!origem) return;
      el.setAttribute("data-embed-src", "https://www.youtube-nocookie.com/embed/" + origem + "rel=0&autoplay=1");
      if (pastor.canal) el.setAttribute("data-embed-fora", pastor.canal + "/videos");
    });
  }

  /* =========================================================
     ASSISTIR AQUI — o vídeo abre numa janela por cima da página
     Cada cartão continua sendo um link de verdade para o YouTube: sem este programa, com
     Ctrl/Cmd, com o botão do meio ou com “abrir em nova aba”, o YouTube abre normalmente.
     Com o programa, um toque abre o vídeo dentro do site, no youtube-nocookie — e nada é
     pedido ao YouTube antes disso, então a página continua leve. Ao fechar, o vídeo para.
     ========================================================= */
  var janelaVideo = null, quemAbriuVideo = null;

  function idDoYouTube(endereco) {
    var m = /(?:watch\?v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/.exec(String(endereco || ""));
    return m ? m[1] : "";
  }

  function fecharVideo() {
    if (!janelaVideo) return;
    if (janelaVideo.parentNode) janelaVideo.parentNode.removeChild(janelaVideo);
    janelaVideo = null;
    doc.documentElement.classList.remove("jc-com-video");
    if (quemAbriuVideo && quemAbriuVideo.focus) { try { quemAbriuVideo.focus(); } catch (erro) {} }
    quemAbriuVideo = null;
  }

  /* Instagram: o script oficial (embed.js) transforma o bloco em player. Carrega uma vez só. */
  var scriptInstagram = null;
  function carregarEmbedInstagram() {
    if (window.instgrm && window.instgrm.Embeds) {
      try { window.instgrm.Embeds.process(); return; } catch (erro) {}
    }
    if (scriptInstagram) return;
    scriptInstagram = doc.createElement("script");
    scriptInstagram.src = "https://www.instagram.com/embed.js";
    scriptInstagram.async = true;
    scriptInstagram.onload = function () {
      try { window.instgrm.Embeds.process(); } catch (erro) {}
    };
    doc.body.appendChild(scriptInstagram);
  }
  /* Plano B do reel: o iframe do próprio Instagram (é o endereço que o bloco oficial usa) */
  function iframeDoInstagram(codigo, titulo) {
    var ifr = doc.createElement("iframe");
    ifr.className = "jc-insta-plano-b";
    ifr.setAttribute("src", "https://www.instagram.com/reel/" + encodeURIComponent(codigo) + "/embed/");
    ifr.setAttribute("title", titulo || "Testemunho no Instagram");
    ifr.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share");
    ifr.setAttribute("allowfullscreen", "");
    ifr.setAttribute("scrolling", "no");
    ifr.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    return ifr;
  }

  function abrirVideo(id, titulo, vertical, endereco, tipo) {
    var caixa, moldura, iframe, fechar, foco = [];
    var insta = tipo === "instagram";
    if (!id || janelaVideo) return;
    janelaVideo = doc.createElement("div");
    janelaVideo.className = "jc-video" + (vertical ? " jc-video--alto" : "");
    janelaVideo.setAttribute("role", "dialog");
    janelaVideo.setAttribute("aria-modal", "true");
    janelaVideo.setAttribute("aria-label", (insta ? "Testemunho no Instagram: " : vertical ? "Vídeo curto: " : "Vídeo: ") + (titulo || (insta ? "Instagram" : "YouTube")));
    janelaVideo.innerHTML = '<div class="jc-video-caixa">' +
      '<button type="button" class="jc-video-fechar" aria-label="Fechar o vídeo">' + icon("close") + "</button>" +
      '<div class="jc-video-moldura"></div>' +
      '<p class="jc-video-pe">' +
        (insta ? '<span class="jc-video-dica">Toque no <strong>▶</strong> do player para começar.</span>' : "") +
        '<a href="' + esc(endereco) + '" target="_blank" rel="noopener">Abrir no ' + (insta ? "Instagram" : "YouTube") + "</a></p></div>";
    caixa = janelaVideo.firstChild;
    moldura = caixa.querySelector(".jc-video-moldura");
    fechar = caixa.querySelector(".jc-video-fechar");
    if (insta) {
      /* O reel entra pelo MESMO código que o menu “⋯ → Incorporar” do Instagram gera:
         o bloco oficial (.instagram-media) + o script embed.js. O script só é chamado
         aqui, no clique — a página abre sem falar com o Instagram. */
      moldura.classList.add("jc-video-moldura--insta");
      moldura.innerHTML = '<blockquote class="instagram-media" data-instgrm-permalink="' +
        esc(endereco || ("https://www.instagram.com/reel/" + encodeURIComponent(id) + "/")) +
        '" data-instgrm-version="14"></blockquote>';
    } else {
      iframe = doc.createElement("iframe");
      iframe.setAttribute("src", "https://www.youtube-nocookie.com/embed/" + id + "?rel=0&autoplay=1&modestbranding=1");
      iframe.setAttribute("title", titulo || "Vídeo do YouTube");
      iframe.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share");
      iframe.setAttribute("allowfullscreen", "");
      iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      moldura.appendChild(iframe);
    }
    doc.body.appendChild(janelaVideo);
    doc.documentElement.classList.add("jc-com-video");
    if (insta) {
      carregarEmbedInstagram();
      /* plano B: se o script do Instagram não desenhar o player (bloqueado, sem rede,
         conta com a incorporação desligada), põe o player direto do Instagram no lugar */
      setTimeout(function () {
        if (!moldura.isConnected || moldura.querySelector("iframe")) return;
        moldura.innerHTML = "";
        moldura.appendChild(iframeDoInstagram(id, titulo));
      }, 2500);
    }
    /* o teclado fica dentro da janela enquanto ela está aberta */
    foco = [fechar].concat([].slice.call(caixa.querySelectorAll("a[href]")));
    janelaVideo.addEventListener("keydown", function (ev) {
      var de, passo;
      if (ev.key !== "Tab" || !foco.length) return;
      de = foco.indexOf(ev.target);
      passo = ev.shiftKey ? -1 : 1;
      ev.preventDefault();
      if (de === -1) { foco[0].focus(); return; }
      foco[(de + passo + foco.length) % foco.length].focus();
    });
    try { fechar.focus(); } catch (erro) {}
  }

  doc.addEventListener("click", function (ev) {
    var alvo = ev.target, link, id, href;
    if (janelaVideo) {                                  /* com a janela aberta, o resto não responde */
      if (alvo === janelaVideo || (alvo.closest && alvo.closest(".jc-video-fechar"))) {
        ev.preventDefault();
        fecharVideo();
      }
      return;
    }
    if (ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;   /* deixa o navegador abrir no YouTube */
    if (!alvo || !alvo.closest) return;
    link = alvo.closest('a[href*="youtube.com/watch"], a[href*="youtube.com/shorts/"]');
    if (!link || !link.closest('[data-videos], .v-destaque, .v-lista, .rail, .tile')) return;
    href = link.getAttribute("href");
    id = idDoYouTube(href);
    if (!id) return;
    ev.preventDefault();
    quemAbriuVideo = link;
    abrirVideo(id, (link.querySelector("h3, .titulo, .tile-title") || {}).textContent || link.getAttribute("title") || "",
      /\/shorts\//.test(href), href);
  });
  /* Reels do Instagram (página Testemunhos): abrem aqui dentro, no formato vertical.
     O Instagram só é chamado no clique — a página abre sem falar com ele. */
  doc.addEventListener("click", function (ev) {
    if (janelaVideo || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var alvo = ev.target;
    if (!alvo || !alvo.closest) return;
    var link = alvo.closest("a[data-insta]");
    if (!link) return;
    var codigo = link.getAttribute("data-insta");
    if (!codigo) return;
    ev.preventDefault();
    quemAbriuVideo = link;
    abrirVideo(codigo, (link.querySelector(".t-insta-titulo") || {}).textContent || "", true,
      link.getAttribute("href"), "instagram");
  });
  doc.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && janelaVideo) { ev.preventDefault(); fecharVideo(); }
  });

  /* =========================================================
     LINK PARA FORA (WhatsApp, Instagram, YouTube, mapa…) — com plano B
     Alguns lugares — por exemplo a prévia do site aberta dentro de outra
     página — bloqueiam abas novas, e aí o clique parece não fazer nada.
     Aqui o link continua abrindo em outra aba; se o navegador recusar,
     ele abre na mesma aba. Ctrl+clique (⌘, Shift, botão do meio) fica
     como antes: o navegador cuida sozinho.
     ========================================================= */
  doc.addEventListener("click", function (ev) {
    if (ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var alvo = ev.target;
    if (!alvo || !alvo.closest) return;
    var a = alvo.closest('a[target="_blank"][href]');
    if (!a) return;
    var fora;
    try { fora = new URL(a.href); } catch (erro) { return; }
    if (!/^https?:$/.test(fora.protocol) || fora.origin === window.location.origin) return;
    ev.preventDefault();
    var nova = null;
    try { nova = window.open(fora.href, "_blank"); } catch (erro) { nova = null; }
    if (nova) { try { nova.opener = null; } catch (erro) {} return; }
    window.location.href = fora.href;       /* aba nova bloqueada: vai na mesma aba */
  });

  /* =========================================================
     VÍDEOS SEMPRE EM DIA (só no site publicado na Vercel)
     A página pergunta ao próprio site — api/videos.js — quais são os vídeos deste momento.
     Se a lista mudou, troca os cartões e guarda a lista nova no aparelho, para a próxima
     visita já abrir em dia. No arquivo único a pergunta nem é feita; em outra hospedagem
     ou sem internet ela fica sem resposta. Nos dois casos a página segue com a cópia, sem erro.

     Capas: o vídeo que já está na cópia usa a capa gravada em assets/videos/. O vídeo novo
     ainda não tem capa gravada: ela vem pelo serviço de imagens da Vercel (/_vercel/image),
     que busca a capa no YouTube e a entrega pelo endereço do próprio site — o navegador de
     quem visita continua sem falar com outros servidores ao abrir a página.
     As larguras e a qualidade usadas aqui precisam constar em vercel.json ("images").
     ========================================================= */
  var CHAVE_VIDEOS = "jc-videos";
  var VIDEOS_AO_VIVO = !ESTATICO && !window.__JC_ARQUIVO_UNICO && /^https?:$/.test(String(window.location.protocol)) &&
    typeof window.fetch === "function" && !!doc.querySelector("[data-videos], [data-video-capa]");

  function ehLista(x) { return Object.prototype.toString.call(x) === "[object Array]"; }
  function capaDoYouTube(id, arquivo, largura) {
    return "/_vercel/image?url=" + encodeURIComponent("https://i.ytimg.com/vi/" + id + "/" + arquivo + ".jpg") + "&w=" + largura + "&q=75";
  }
  /* Aproveita só o que tem o formato esperado: código do vídeo, título, data e referência. */
  function listaLimpa(lista) {
    var saida = [];
    if (!ehLista(lista)) return null;
    cada(lista, function (v) {
      if (!v || !/^[A-Za-z0-9_-]{11}$/.test(String(v.id)) || typeof v.titulo !== "string" || !v.titulo || v.titulo.length > 300) return;
      saida.push({ id: String(v.id), titulo: v.titulo, data: /^\d{4}-\d\d-\d\d$/.test(String(v.data)) ? String(v.data) : "",
        referencia: typeof v.referencia === "string" ? v.referencia.slice(0, 60) : "" });
    });
    return saida.length ? saida : null;
  }
  function listasLimpas(bruto) {
    if (!bruto || typeof bruto !== "object" || !/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(String(bruto.geradoEm))) return null;
    var saida = { geradoEm: String(bruto.geradoEm) }, achou = false;
    cada(["pastor", "pastora"], function (quem) {
      var bloco = bruto[quem] && typeof bruto[quem] === "object" ? bruto[quem] : {};
      saida[quem] = { videos: listaLimpa(bloco.videos), shorts: listaLimpa(bloco.shorts) };
      if (saida[quem].videos || saida[quem].shorts) achou = true;
    });
    return achou ? saida : null;
  }
  /* Junta a lista nova com a cópia do site: quem já está na cópia mantém a capa gravada e a duração. */
  function comCopia(nova) {
    function vestir(v, conhecidos, curto) {
      var c = null;
      cada(conhecidos || [], function (x) { if (x.id === v.id) c = x; });
      var item = { id: v.id, titulo: v.titulo, referencia: v.referencia, data: v.data || (c && c.data) || "", duracao: (c && c.duracao) || "" };
      if (c && c.capa) {
        item.capa = c.capa; item.capaPequena = c.capaPequena; item.capaGrande = c.capaGrande;
      } else if (curto) {
        item.capa = capaDoYouTube(v.id, "oar2", 320); item.capaGrande = capaDoYouTube(v.id, "oar2", 640);
        item.capaReserva = capaDoYouTube(v.id, "hqdefault", 480);
      } else {
        item.capaPequena = capaDoYouTube(v.id, "mqdefault", 320); item.capa = capaDoYouTube(v.id, "hqdefault", 480);
        item.capaGrande = capaDoYouTube(v.id, "hq720", 960); item.capaReserva = item.capa;
      }
      return item;
    }
    var saida = {};
    cada(["pastor", "pastora"], function (quem) {
      var copia = V[quem] || {}, bloco = {}, chave;
      for (chave in copia) if (Object.prototype.hasOwnProperty.call(copia, chave)) bloco[chave] = copia[chave];   /* nome, canal… são os do site */
      if (nova[quem].videos) bloco.videos = nova[quem].videos.map(function (v) { return vestir(v, copia.videos, false); });
      if (nova[quem].shorts) bloco.shorts = nova[quem].shorts.map(function (v) { return vestir(v, copia.shorts, true); });
      saida[quem] = bloco;
    });
    return saida;
  }
  function lembrarVideos(lista) { try { window.localStorage.setItem(CHAVE_VIDEOS, JSON.stringify(lista)); } catch (erro) {} }
  function esquecerVideos() { try { window.localStorage.removeItem(CHAVE_VIDEOS); } catch (erro) {} }
  function videosLembrados() {
    try {
      var lista = listasLimpas(JSON.parse(window.localStorage.getItem(CHAVE_VIDEOS) || "null"));
      /* só vale se for mais nova que a cópia que veio com o site */
      return lista && lista.geradoEm > String(V.geradoEm || V.atualizadoEm || "") ? lista : null;
    } catch (erro) { return null; }
  }

  var videosDaVisitaAnterior = VIDEOS_AO_VIVO ? videosLembrados() : null;
  desenharVideos(videosDaVisitaAnterior ? comCopia(videosDaVisitaAnterior) : V);

  if (VIDEOS_AO_VIVO) {
    /* capa que não carregou: tenta a de reserva; se ela também falhar, some só a imagem (o cartão continua lá) */
    doc.addEventListener("error", function (ev) {
      var img = ev.target, reserva;
      if (!img || img.nodeName !== "IMG") return;
      reserva = img.getAttribute("data-reserva");
      if (reserva !== null) {
        img.removeAttribute("data-reserva");
        if (reserva && reserva !== img.getAttribute("src")) { img.setAttribute("src", reserva); return; }
      }
      if ((img.getAttribute("src") || "").indexOf("/_vercel/image?") !== 0) return;
      if (img.getAttribute("data-capa-da-pagina")) img.setAttribute("src", img.getAttribute("data-capa-da-pagina"));
      else img.style.visibility = "hidden";
    }, true);

    (function () {
      var controle = window.AbortController ? new window.AbortController() : null;
      if (controle) window.setTimeout(function () { controle.abort(); }, 10000);
      window.fetch("api/videos", controle ? { signal: controle.signal } : {}).then(function (resposta) {
        if (resposta.status === 404) {                 /* esta hospedagem não tem a atualização automática */
          esquecerVideos();
          if (videosDaVisitaAnterior) desenharVideos(V);
        }
        return resposta.ok ? resposta.json() : null;
      }).then(function (bruto) {
        var nova = listasLimpas(bruto);
        if (!nova) return;
        /* uma lista que o YouTube não entregou desta vez continua sendo a da visita anterior */
        cada(["pastor", "pastora"], function (quem) {
          cada(["videos", "shorts"], function (qual) {
            if (!nova[quem][qual] && videosDaVisitaAnterior) nova[quem][qual] = videosDaVisitaAnterior[quem][qual];
          });
        });
        lembrarVideos(nova);
        desenharVideos(comCopia(nova));
      })["catch"](function () {});                     /* sem internet ou resposta estranha: fica como está */
    })();
  }

  desenharIcones(doc);

  /* Ano automático */
  var ano = new Date().getFullYear();
  cada(doc.querySelectorAll("[data-year]"), function (el) { el.textContent = ano; });

  /* =========================================================
     PRÓXIMO CULTO e VERSÍCULO DO DIA (dependem do dia e da hora)
     ========================================================= */
  var DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  function agoraEmSaoPaulo() {
    var d = new Date();
    try {
      var partes = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
      var p = {};
      cada(partes, function (x) { p[x.type] = x.value; });
      var dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
      if (dia >= 0) return { dia: dia, minutos: (parseInt(p.hour, 10) % 24) * 60 + parseInt(p.minute, 10) };
    } catch (erro) { /* navegador antigo: usa o relógio do aparelho */ }
    return { dia: d.getDay(), minutos: d.getHours() * 60 + d.getMinutes() };
  }
  /* dia de hoje em São Paulo, no formato "MM-DD" (a chave da lista do Versículo do Dia) */
  function hojeEmSaoPaulo() {
    var d = new Date(), p = {};
    try {
      cada(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", month: "2-digit", day: "2-digit" }).formatToParts(d), function (x) { p[x.type] = x.value; });
      if (p.month && p.day) return p.month + "-" + p.day;
    } catch (erro) { /* navegador antigo: usa o relógio do aparelho */ }
    return ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function horaFalada(hhmm) {
    var p = String(hhmm).split(":");
    return parseInt(p[0], 10) + "h" + (p[1] && p[1] !== "00" ? p[1] : "");
  }
  function proximoCulto() {
    var cultos = D.cultos || [];
    if (!cultos.length) return null;
    var agora = agoraEmSaoPaulo(), melhor = null;
    cada(cultos, function (c) {
      var p = String(c.hora).split(":");
      var inicio = parseInt(p[0], 10) * 60 + parseInt(p[1] || "0", 10);
      var dias = (c.dia - agora.dia + 7) % 7;
      if (dias === 0 && inicio <= agora.minutos) dias = 7;         /* o de hoje já começou: fica para a semana que vem */
      var falta = dias * 1440 + inicio - agora.minutos;
      if (!melhor || falta < melhor.falta) melhor = { culto: c, dias: dias, falta: falta };
    });
    var quando = melhor.dias === 0 ? "hoje" : melhor.dias === 1 ? "amanhã" : DIAS[melhor.culto.dia];
    melhor.texto = quando + ", às " + horaFalada(melhor.culto.hora);
    melhor.chave = melhor.culto.dia + "-" + melhor.culto.hora;
    return melhor;
  }
  if (!ESTATICO) {
    var prox = proximoCulto();
    if (prox) {
      cada(doc.querySelectorAll("[data-proximo-frase]"), function (el) { el.innerHTML = "Próximo culto: <strong>" + esc(prox.texto) + "</strong>"; });
      cada(doc.querySelectorAll("[data-culto]"), function (el) {
        if (el.getAttribute("data-culto") === prox.chave) el.classList.add("is-next"); else el.classList.remove("is-next");
      });
    }
    /* Versículo do Dia: um para cada dia do ano (assets/versiculos-data.js, gravado por tools/biblia/montar-versiculos.py).
       Cada dia traz [trecho na página da Bíblia, referência, texto]. O botão “Ler a Bíblia” abre a página no capítulo do dia. */
    var versiculos = window.SITE_VERSICULOS || {};
    var doDia = (versiculos.dias || {})[hojeEmSaoPaulo()];
    if (doDia && doDia[2]) {
      cada(doc.querySelectorAll("[data-versiculo-texto]"), function (el) { el.textContent = doDia[2]; });
      cada(doc.querySelectorAll("[data-versiculo-ref]"), function (el) { el.textContent = doDia[1]; });
      cada(doc.querySelectorAll("[data-versiculo-traducao]"), function (el) { el.textContent = (versiculos.traducao || {}).nome || ""; });
      cada(doc.querySelectorAll("[data-versiculo-link]"), function (el) {
        if (/^[1-3A-Z][A-Z0-9]{2}\.\d+\.\d+(-\d+)?$/.test(doDia[0])) el.setAttribute("href", "biblia.html#" + doDia[0]);
      });
    }
  }

  /* =========================================================
     CARROSSEL DE DESTAQUES
     Sem JavaScript continua funcionando: dá para deslizar com o dedo.
     ========================================================= */
  function rolarPara(el, x, suave) {
    try {
      if (typeof el.scrollTo === "function") el.scrollTo({ left: x, behavior: suave && !poucoMovimento ? "smooth" : "auto" });
      else el.scrollLeft = x;
    } catch (erro) { el.scrollLeft = x; }
  }
  cada(doc.querySelectorAll("[data-carousel]"), function (car) {
    var trilho = car.querySelector(".car-track");
    if (!trilho || trilho.children.length < 2) return;
    var total = trilho.children.length, atual = 0, sobre = false;
    var passaSozinho = !ESTATICO && !poucoMovimento;      /* quem pediu “menos movimento” no aparelho vê o carrossel parado */
    var parado = !passaSozinho;
    var ui = car.querySelector(".car-ui");
    if (!ui) { ui = doc.createElement("div"); ui.className = "car-ui"; car.appendChild(ui); }
    var pontos = "";
    for (var i = 0; i < total; i++) pontos += '<button class="car-ponto" type="button" data-ir="' + i + '" aria-label="Mostrar o destaque ' + (i + 1) + " de " + total + '"></button>';
    ui.innerHTML =
      '<button class="car-seta car-ant" type="button" data-passo="-1" aria-label="Destaque anterior">' + icon("esq") + "</button>" +
      '<button class="car-seta car-prox" type="button" data-passo="1" aria-label="Próximo destaque">' + icon("dir") + "</button>" +
      '<div class="car-pe">' + pontos + (passaSozinho ? '<button class="car-pausa" type="button"></button>' : "") + "</div>";
    var botaoPausa = ui.querySelector(".car-pausa");

    function marcar(n) {
      atual = n;
      cada(ui.querySelectorAll(".car-ponto"), function (b, k) {
        if (k === n) { b.classList.add("is-ativo"); b.setAttribute("aria-current", "true"); }
        else { b.classList.remove("is-ativo"); b.removeAttribute("aria-current"); }
      });
    }
    function ir(n, suave) {
      n = (n + total) % total;
      rolarPara(trilho, n * trilho.clientWidth, suave);
      marcar(n);
    }
    function pintarPausa() {
      if (!botaoPausa) return;
      botaoPausa.innerHTML = icon(parado ? "tocar" : "pausa");
      botaoPausa.setAttribute("aria-label", parado ? "Voltar a passar os destaques sozinho" : "Parar de passar os destaques sozinho");
      botaoPausa.setAttribute("aria-pressed", parado ? "true" : "false");
    }
    function parar() { if (!parado) { parado = true; pintarPausa(); } }

    ui.addEventListener("click", function (ev) {
      var b = ev.target;
      while (b && b !== ui && b.nodeName !== "BUTTON") b = b.parentNode;
      if (!b || b === ui) return;
      if (botaoPausa && b === botaoPausa) { parado = !parado; pintarPausa(); return; }
      parar();
      if (b.hasAttribute("data-ir")) ir(parseInt(b.getAttribute("data-ir"), 10), true);
      else ir(atual + parseInt(b.getAttribute("data-passo"), 10), true);
    });
    var espera = null;
    trilho.addEventListener("scroll", function () {
      if (espera) return;
      espera = setTimeout(function () {
        espera = null;
        if (trilho.clientWidth) marcar(Math.max(0, Math.min(total - 1, Math.round(trilho.scrollLeft / trilho.clientWidth))));
      }, 90);
    }, { passive: true });
    cada(["touchstart", "pointerdown", "wheel", "keydown"], function (tipo) { trilho.addEventListener(tipo, parar, { passive: true }); });
    car.addEventListener("focusin", parar);
    car.addEventListener("mouseenter", function () { sobre = true; });
    car.addEventListener("mouseleave", function () { sobre = false; });

    marcar(0);
    pintarPausa();
    if (passaSozinho) {
      setInterval(function () {
        if (parado || sobre || doc.hidden || !car.offsetParent) return;
        ir(atual + 1, true);
      }, 7000);
    }
  });

  /* Setas dos trilhos (depoimentos, vídeos curtos) */
  cada(doc.querySelectorAll("[data-rail-nav]"), function (nav) {
    var trilho = doc.getElementById(nav.getAttribute("data-rail-nav"));
    if (!trilho) return;
    nav.innerHTML = '<button type="button" data-passo="-1" aria-label="Ver os anteriores">' + icon("esq") + "</button>" +
      '<button type="button" data-passo="1" aria-label="Ver os próximos">' + icon("dir") + "</button>";
    nav.onclick = function (ev) {
      var b = ev.target;
      while (b && b !== nav && b.nodeName !== "BUTTON") b = b.parentNode;
      if (!b || b === nav) return;
      var item = trilho.children[0];
      var passo = item ? item.getBoundingClientRect().width + 20 : 300;
      rolarPara(trilho, trilho.scrollLeft + passo * parseInt(b.getAttribute("data-passo"), 10), true);
    };
  });

  /* =========================================================
     VÍDEO E MAPA “SOB DEMANDA”
     Nada de fora é carregado até a pessoa tocar no botão. Só então o
     YouTube ou o Google Maps aparecem dentro da página.
     ========================================================= */
  doc.addEventListener("click", function (ev) {
    var b = ev.target;
    while (b && b !== doc && !(b.nodeType === 1 && b.hasAttribute("data-embed-abrir"))) b = b.parentNode;
    if (!b || b === doc) return;
    var caixa = b;
    while (caixa && caixa !== doc && !(caixa.nodeType === 1 && caixa.hasAttribute("data-embed"))) caixa = caixa.parentNode;
    if (!caixa || caixa === doc) return;
    var src = caixa.getAttribute("data-embed-src"), fora = caixa.getAttribute("data-embed-fora");
    if (!src) return;
    ev.preventDefault();
    if (!/^https?:$/.test(String(window.location.protocol))) {
      /* arquivo aberto direto do computador: o YouTube e o Maps não aceitam ser mostrados aqui dentro */
      if (fora) window.open(fora, "_blank", "noopener");
      return;
    }
    var quadro = doc.createElement("iframe");
    quadro.setAttribute("src", src);
    quadro.setAttribute("title", caixa.getAttribute("data-embed-titulo") || "Conteúdo incorporado");
    quadro.setAttribute("loading", "lazy");
    quadro.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share");
    quadro.setAttribute("allowfullscreen", "");
    quadro.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    caixa.appendChild(quadro);
    caixa.setAttribute("data-embed-ligado", "");

    /* Botão “Voltar”: tira o mapa/vídeo de dentro do cartão e devolve tudo como era,
       sem recarregar a página. (Esc também fecha.) */
    var voltar = doc.createElement("button");
    voltar.type = "button";
    voltar.className = "embed-voltar";
    voltar.innerHTML = icon("esq") + "<span>Voltar</span>";
    voltar.setAttribute("title", "Fechar e voltar para a foto");
    voltar.setAttribute("aria-label", "Fechar e voltar para a foto");
    function fechar() {
      if (quadro.parentNode) quadro.parentNode.removeChild(quadro);
      if (voltar.parentNode) voltar.parentNode.removeChild(voltar);
      caixa.removeAttribute("data-embed-ligado");
      doc.removeEventListener("keydown", tecla);
      try { b.focus(); } catch (erro) {}
    }
    function tecla(ev2) { if (ev2.key === "Escape" || ev2.key === "Esc") fechar(); }
    voltar.addEventListener("click", fechar);
    doc.addEventListener("keydown", tecla);
    caixa.appendChild(voltar);
    try { quadro.focus(); } catch (erro) {}
  });

  /* =========================================================
     BOTÕES “COPIAR” — <button data-copy="texto" data-copy-msg="id" data-copy-ok="Chave PIX copiada">
     ========================================================= */
  cada(doc.querySelectorAll("[data-copy]"), function (b) {
    var rotulo = b.innerHTML, volta = null;
    b.addEventListener("click", function () {
      var txt = b.getAttribute("data-copy") || get("marca.pix") || "";
      var saida = doc.getElementById(b.getAttribute("data-copy-msg") || "");
      var frase = b.getAttribute("data-copy-ok") || "Copiado";
      function deuCerto() {
        if (saida) saida.textContent = frase + ": " + txt;
        b.innerHTML = icon("check") + " Copiado!";
        clearTimeout(volta);
        volta = setTimeout(function () { b.innerHTML = rotulo; }, 2600);
      }
      function jeitoAntigo() {
        var ta = doc.createElement("textarea");
        ta.value = txt; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        doc.body.appendChild(ta); ta.select();
        try { if (doc.execCommand("copy")) deuCerto(); else throw new Error("copy"); }
        catch (erro) { if (saida) saida.textContent = "Copie manualmente: " + txt; }
        doc.body.removeChild(ta);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(deuCerto, jeitoAntigo);
      else jeitoAntigo();
    });
  });

  /* =========================================================
     FORMULÁRIO “PLANEJE SUA VISITA” → WhatsApp
     (nenhum dado é gravado em servidor: a conversa abre no próprio
     WhatsApp do visitante — ver Política de Privacidade)
     ========================================================= */
  /* =========================================================
     AVISO DE CONVERSÃO (botão do formulário → WhatsApp)
     Nada de script de terceiros é carregado daqui: o aviso só vale para quem já
     estiver na página. No dia em que a igreja colar o código do Google Tag Manager,
     do GA4, do Google Ads ou do Meta Pixel, estes avisos passam a contar a conversão
     sem precisar mexer no site. Sem nenhum deles, nada é enviado para fora.
     ========================================================= */
  function avisarConversao(origem) {
    try {
      if (window.dataLayer && typeof window.dataLayer.push === "function") {
        window.dataLayer.push({ event: "lead_whatsapp", formulario: origem });
      }
      if (typeof window.gtag === "function") {
        window.gtag("event", "generate_lead", { metodo: "whatsapp", formulario: origem });
      }
      if (typeof window.fbq === "function") window.fbq("track", "Lead");
      if (typeof window.JC_LEAD === "function") window.JC_LEAD({ origem: origem });
    } catch (erro) {}
  }

  var form = doc.getElementById("form-visita");
  if (form) {
    var erroNome = doc.getElementById("f-nome-erro");
    var mostrarErro = function (mostrar) {
      if (erroNome) erroNome.hidden = !mostrar;
      if (mostrar) form.elements.nome.setAttribute("aria-invalid", "true");
      else form.elements.nome.removeAttribute("aria-invalid");
    };
    /* enquanto a pessoa digita o nome, o aviso vermelho sai */
    form.elements.nome.addEventListener("input", function () { mostrarErro(false); });

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var nome = (form.elements.nome.value || "").trim();
      var quando = form.elements.quando ? form.elements.quando.value : "";
      var msg = (form.elements.mensagem.value || "").trim();
      if (nome.length < 2) {
        mostrarErro(true);
        form.elements.nome.focus();
        return;
      }
      mostrarErro(false);
      /* A mensagem já vai com o nome e o culto escolhido: a equipe responde com contexto. */
      var texto = "Olá! Vim pelo site da Igreja Jardim Cristão.\n" +
        "Meu nome é " + nome + ".\n" +
        (quando ? "Culto que pretendo visitar: " + quando + ".\n" : "Gostaria de saber os horários dos cultos.\n") +
        (msg ? "Recado: " + msg + "\n" : "") +
        "Podem me passar mais informações? Obrigado(a)!";
      avisarConversao("formulario_visita");
      window.open(comTexto(waUrl, texto), "_blank", "noopener");
    });
  }

  /* =========================================================
     LINK QUE LEVA A UM TRECHO DA PÁGINA (ex.: contato.html#visita)
     Enquanto as letras e os vídeos terminam de entrar, a página pode “andar”.
     Aqui o trecho pedido é reposicionado — desde que a pessoa ainda não tenha
     rolado a página por conta própria.
     ========================================================= */
  if (!ESTATICO && window.location.hash.length > 1) {
    var mexeu = false;
    cada(["wheel", "touchmove", "keydown", "mousedown"], function (tipo) {
      window.addEventListener(tipo, function () { mexeu = true; }, { passive: true });
    });
    var alinhar = function () {
      if (mexeu) return;
      var id = window.location.hash.slice(1), alvo = null;
      try { id = decodeURIComponent(id); } catch (erro) {}
      try { alvo = doc.getElementById(id); } catch (erro2) {}
      if (!alvo || !alvo.scrollIntoView || alvo.hasAttribute("data-pagina")) return;
      var antes = raiz.style.scrollBehavior;
      raiz.style.scrollBehavior = "auto";       /* sem animação: é só um acerto de posição */
      void raiz.offsetHeight;
      alvo.scrollIntoView();
      raiz.style.scrollBehavior = antes;
    };
    alinhar();
    window.addEventListener("load", function () { alinhar(); setTimeout(alinhar, 350); });
    if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) doc.fonts.ready.then(alinhar);
  }

  /* =========================================================
     INSTALAR COMO APP (PWA) — botão #btn-instalar
     ========================================================= */
  var convite = null, botaoInstalar = doc.getElementById("btn-instalar");
  window.addEventListener("beforeinstallprompt", function (ev) { ev.preventDefault(); convite = ev; });
  if (botaoInstalar) {
    botaoInstalar.addEventListener("click", function () {
      if (convite) { convite.prompt(); convite = null; return; }
      var dica = doc.getElementById("app-hint");
      if (dica) {
        dica.style.color = "#F8CF85";
        if (dica.scrollIntoView) dica.scrollIntoView({ block: "center", behavior: poucoMovimento ? "auto" : "smooth" });
      }
    });
  }
  /* Página da Bíblia (assets/biblia.js): começa depois que o cabeçalho e o rodapé estão montados */
  if (window.JC_BIBLIA && window.JC_BIBLIA.iniciar) {
    window.JC_BIBLIA.iniciar({ estatico: ESTATICO, chaveYouVersion: (D.youversion || {}).chave });
  }

  if (!ESTATICO && "serviceWorker" in navigator && window.location.protocol === "https:") {
    /* Quando o site muda, o service worker novo assume o comando. Nesse momento a página
       se atualiza sozinha (uma vez por sessão), para ninguém continuar vendo a versão antiga. */
    var jaTinhaSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!jaTinhaSW) return;                      /* primeira instalação: nada a recarregar */
      try {
        if (sessionStorage.getItem("jc-atualizou") === "1") return;
        sessionStorage.setItem("jc-atualizou", "1");
      } catch (erro) {}
      window.location.reload();
    });
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();

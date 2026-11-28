/* =========================================================
   ARQUIVO ÚNICO — parte 2 de 2: roda DEPOIS do app.js do site.

   No site normal cada página é um arquivo, e o navegador troca de arquivo a
   cada clique. Aqui todas as páginas estão dentro de um arquivo só: este
   trecho mostra uma de cada vez e cuida do que o navegador faria sozinho —
   trocar de página nos cliques, botão Voltar, título da aba e item ativo
   do menu.

   Não é preciso mexer aqui para mudar o conteúdo do site.
   ========================================================= */
(function (w, d) {
  "use strict";

  var h = d.documentElement;
  var tem = Object.prototype.hasOwnProperty;

  function cada(lista, fn) { for (var i = 0; i < lista.length; i++) fn(lista[i], i); }

  function principal() {
    var cfg = w.__jcCfg || {};
    var ARQUIVOS = cfg.arquivos || {};       // "sobre" (de sobre.html) → id da página dentro deste arquivo
    var RENOMEADOS = cfg.renomeados || {};   // "dizimos-e-ofertas#solidario" → id que o trecho recebeu aqui
    var INICIO = cfg.inicio || "inicio";
    var IMAGENS = w.__jcImagens || {};

    /* ---------- 1. Consertos no que o app.js acabou de montar ----------
       Ele monta cabeçalho e rodapé com links do tipo "sobre.html".
       Aqui esses links passam a apontar para dentro deste arquivo ("#sobre"). */
    function paraHash(href) {
      var m = /^(?:\.\/)?([^\/#?:]+)\.html(?:#(.*))?$/.exec(href || "");
      if (!m || !tem.call(ARQUIVOS, m[1])) return null;
      if (!m[2]) return "#" + ARQUIVOS[m[1]];
      var chave = m[1] + "#" + m[2];
      return "#" + (tem.call(RENOMEADOS, chave) ? RENOMEADOS[chave] : m[2]);
    }
    function arrumar(raiz) {
      cada(raiz.querySelectorAll("a[href]"), function (a) {
        var href = a.getAttribute("href"), novo = paraHash(href);
        if (novo) { a.setAttribute("href", novo); return; }
        if (/^https?:/i.test(href) && !a.getAttribute("target")) {   // outros sites abrem em outra aba
          a.setAttribute("target", "_blank");
          if (!a.getAttribute("rel")) a.setAttribute("rel", "noopener");
        }
      });
      cada(raiz.querySelectorAll("img[src]"), function (img) {
        var src = (img.getAttribute("src") || "").replace(/^\.\//, "");
        if (tem.call(IMAGENS, src)) img.setAttribute("src", IMAGENS[src]);
      });
    }
    arrumar(d.body);

    /* ---------- 2. Navegação entre as páginas ---------- */
    var paginas = {};
    cada(d.querySelectorAll("[data-pagina]"), function (p) { paginas[p.getAttribute("data-pagina")] = p; });
    if (!paginas[INICIO]) throw new Error("Arquivo único: não achei a página inicial.");

    var visivel = null;   // página que está na tela
    var atual = null;     // id que está na tela (de uma página ou de um trecho dela); "" = início, sem #
    var rolagem = {};     // altura em que o visitante estava em cada página (para o botão Voltar)

    function paginaDe(el) {
      while (el && el.nodeType === 1) {
        if (el.hasAttribute("data-pagina")) return el;
        el = el.parentNode;
      }
      return null;
    }
    function hashAtual() {
      var s = "";
      try { s = String(w.location.hash || "").replace(/^#/, ""); } catch (e) {}
      try { return decodeURIComponent(s); } catch (e2) { return s; }
    }
    function semAnimar(fn) {   // ao trocar de página a tela não deve "deslizar" de uma ponta à outra
      var antes = h.style.scrollBehavior;
      h.style.scrollBehavior = "auto";
      void h.offsetHeight;     // faz o navegador aplicar a troca acima já; sem isto, Chrome e Firefox
                               // ainda rolariam "suave" quando o destino é o topo da página
      try { fn(); } catch (e) {}
      h.style.scrollBehavior = antes;
    }
    function rolarPara(y) { try { w.scrollTo(0, y); } catch (e) {} }
    function rolarAte(el) { if (el.scrollIntoView) el.scrollIntoView(); }
    function focar(el) {       // leva o foco do teclado/leitor de tela para a página que acabou de abrir
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
      try { el.focus({ preventScroll: true }); } catch (e) {}
    }

    function marcarMenu(id) {
      cada(d.querySelectorAll("#site-header a.nav-link, #site-header a.m-link"), function (a) {
        var ativo = a.getAttribute("href") === "#" + id;
        if (ativo) a.classList.add("is-active"); else a.classList.remove("is-active");
        if (a.classList.contains("nav-link")) {
          if (ativo) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
        }
      });
    }
    /* O site realça o trecho de destino de um link com a regra ":target" do CSS (ex.: o artigo da
       Confissão de Fé citado em outra página). Aqui o endereço é trocado sem recarregar, e ":target"
       não acompanha: por isso o trecho de destino recebe a classe "is-alvo", que o CSS trata igual. */
    var alvo = null;
    function marcarAlvo(el) {
      if (alvo) alvo.classList.remove("is-alvo");
      alvo = el || null;
      if (alvo) alvo.classList.add("is-alvo");
    }
    function fecharMenu() {
      var botao = d.getElementById("nav-toggle"), menu = d.getElementById("mobile-menu");
      if (botao && menu && !menu.hidden) botao.click();
    }

    function lembrar() {       // guarda a altura em que a pessoa está na página que vai sair da tela
      if (visivel) rolagem[visivel.getAttribute("data-pagina")] = w.pageYOffset || h.scrollTop || 0;
    }

    function mostrar(pg) {
      if (visivel === pg) return false;
      visivel = pg;
      var id = pg.getAttribute("data-pagina");
      h.setAttribute("data-atual", id);
      var titulo = pg.getAttribute("data-titulo");
      if (titulo) d.title = titulo;
      marcarMenu(id);
      return true;
    }

    /* Leva a um id — de uma página ("sobre") ou de um trecho dentro de uma página ("visita").
       origem: "clique", "historico" (botões Voltar/Avançar) ou "abertura" (ao abrir o arquivo). */
    function ir(id, origem) {
      var el = id ? d.getElementById(id) : paginas[INICIO];
      var pg = el ? paginaDe(el) : null;
      if (!pg) return false;
      var mudou = mostrar(pg);
      fecharMenu();
      marcarAlvo(el !== pg ? el : null);
      atual = id;
      if (origem === "clique" && mudou) focar(pg);
      if (origem === "historico") {                       // Voltar/Avançar: retoma de onde a pessoa estava
        if (mudou) {
          var y = rolagem[pg.getAttribute("data-pagina")] || 0;
          semAnimar(function () { rolarPara(y); });
        }                                                 // (na mesma página, o próprio navegador devolve a posição)
      } else if (el !== pg) {                             // um trecho dentro da página
        if (origem === "clique" && !mudou) rolarAte(el);  // mesma página: rolagem suave do próprio site
        else semAnimar(function () { rolarAte(el); });
      } else if (origem === "clique") {                   // página nova começa do topo
        semAnimar(function () { rolarPara(0); });
      }
      return true;
    }

    function sincronizar(id) {   // põe o "#página" no endereço, para o Voltar e o recarregar funcionarem
      if (hashAtual() === id) return;
      var marca = "#" + encodeURIComponent(id);
      try {                      // jeito preferido: funciona também dentro de molduras de pré-visualização
        w.history.pushState(null, "", String(w.location.href).replace(/#.*$/, "") + marca);
        return;
      } catch (e) {}
      try { w.location.hash = marca; } catch (e2) {}
    }

    d.addEventListener("click", function (ev) {
      if (ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      var a = ev.target;
      while (a && a !== d && !(a.nodeType === 1 && a.nodeName === "A" && a.hasAttribute("href"))) a = a.parentNode;
      if (!a || a === d) return;
      var janela = a.getAttribute("target");
      if (janela && janela !== "_self") return;
      var href = a.getAttribute("href");
      var hash = href.charAt(0) === "#" ? href : paraHash(href);
      if (!hash) return;                                  // outro site, telefone, e-mail…
      var id = hash.slice(1);
      try { id = decodeURIComponent(id); } catch (e) {}
      if (!id) { ev.preventDefault(); return; }           // href="#" sozinho não leva a lugar nenhum
      var destino = d.getElementById(id);
      if (!destino) return;
      ev.preventDefault();
      if (paginaDe(destino)) {
        lembrar();
        sincronizar(id);   // antes de trocar de página: assim o navegador também guarda a altura certa
        ir(id, "clique");
        return;
      }
      // destino fora das páginas (ex.: "Pular para o conteúdo principal"): leva o foco e a tela até lá
      if (!destino.hasAttribute("tabindex")) destino.setAttribute("tabindex", "-1");
      try { destino.focus(); } catch (e2) {}
      rolarAte(destino);
    }, false);

    // Botões Voltar e Avançar do navegador, em dois tempos:
    //  - "popstate" acontece ANTES de o navegador mexer na rolagem: é a hora de guardar onde a pessoa estava;
    //  - "hashchange" acontece DEPOIS de o navegador tentar devolver a rolagem por conta própria: trocando a
    //    página aqui, a posição guardada por este script é a que vale no final.
    // Entre um e outro, a rolagem "suave" do site fica desligada. Sem isso o Firefox devolve a rolagem
    // deslizando, a troca de página acontece no meio do caminho e a tela vai parar mais abaixo do que devia.
    var soltarRolagem = null;
    function segurarRolagem() {
      if (soltarRolagem) return;
      var antes = h.style.scrollBehavior, relogio = null;
      h.style.scrollBehavior = "auto";
      void h.offsetHeight;                                // aplica a troca já (mesmo motivo de semAnimar)
      soltarRolagem = function () {
        if (relogio) w.clearTimeout(relogio);
        relogio = null;
        soltarRolagem = null;
        h.style.scrollBehavior = antes;
      };
      relogio = w.setTimeout(function () { if (soltarRolagem) soltarRolagem(); }, 500);   // garantia, se o "hashchange" não vier
    }
    w.addEventListener("popstate", function () { lembrar(); segurarRolagem(); }, false);
    w.addEventListener("hashchange", function () {
      var id = hashAtual();
      if (id !== atual) ir(id, "historico");              // (se for igual, já é o que está na tela)
      if (soltarRolagem) soltarRolagem();
    }, false);

    if (!ir(hashAtual(), "abertura")) ir("", "abertura");
  }

  try {
    principal();
    w.__jcUnico = 1;
  } catch (erro) {
    // Se algo falhar, volta ao modo simples: todas as páginas visíveis, uma depois da outra.
    h.className = h.className.replace(/(^|\s)js(?=\s|$)/, "$1");
    if (w.console && w.console.error) w.console.error(erro);
  }
})(window, document);

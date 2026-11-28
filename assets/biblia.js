/* =========================================================
   biblia.js — a página “Bíblia” (biblia.html)

   Mostra o texto bíblico dentro do site: a pessoa escolhe o livro, o
   capítulo e a tradução, aumenta a letra, toca nos versículos para
   copiar ou compartilhar e pode abrir o mesmo capítulo no YouVersion.

   De onde vem o texto
     1. Traduções guardadas no site (assets/biblia/): funcionam sempre,
        até sem internet. A lista e os créditos estão em
        assets/biblia/indice.js (gravado por tools/biblia/montar-biblia.py).
     2. Traduções do YouVersion: aparecem quando a igreja tem a chave da
        Plataforma YouVersion (campo youversion.chave de assets/site-data.js).
        O texto é pedido ao YouVersion, capítulo por capítulo, e aparece
        aqui com o crédito que cada editora exige.

   Para mudar textos da página, edite biblia.html. Este arquivo não
   precisa ser editado.
   ========================================================= */
(function () {
  "use strict";

  var doc = document;
  var B = window.SITE_BIBLIA || {};
  var LIVROS = B.livros || [];                 /* [código, nome, abreviatura, nº de capítulos, "at" ou "nt"] */
  var YOUVERSION = "https://api.youversion.com/v1";
  var CHAVE_GUARDADA = "jc-biblia";            /* última leitura e tamanho da letra, guardados no aparelho */
  var TAMANHOS = [0.9, 1, 1.15, 1.3, 1.5];
  var guardados = {};                          /* "nbv/JHN" → { caps: [[versículos]], extras: {d, p} } */
  var esperando = {};                          /* "nbv/JHN" → quem está esperando esse livro chegar */
  var traducoes = [];                          /* as do site + as do YouVersion (quando há chave) */
  var estado = { t: "", l: "JHN", c: 1, tam: 1 };
  var alvo = [];                               /* versículos pedidos no endereço (#JHN.3.16) */
  var escolhidos = [];                         /* versículos que a pessoa tocou */
  var pedido = 0;                              /* número do capítulo pedido por último (ignora respostas atrasadas) */
  var chaveYV = "";
  var el = {};

  function cada(lista, fn) { for (var i = 0; i < lista.length; i++) fn(lista[i], i); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function semAcento(s) { return String(s).toLowerCase().normalize ? String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : String(s).toLowerCase(); }
  function livro(codigo) { for (var i = 0; i < LIVROS.length; i++) if (LIVROS[i][0] === codigo) return LIVROS[i]; return null; }
  function traducao(id) { for (var i = 0; i < traducoes.length; i++) if (traducoes[i].id === id) return traducoes[i]; return null; }
  function temLivro(t, codigo) {
    var info = livro(codigo);
    if (!t || !info) return false;
    if (t.indice) return !!t.indice.livros[codigo];              /* o índice da tradução é a palavra final */
    if (t.livros) return t.livros.indexOf(codigo) !== -1;        /* antes do índice: a lista de livros da API */
    return t.so !== "nt" || info[4] === "nt";
  }

  /* ---------- livros guardados no site: cada arquivo chama JC_BIBLIA.livro(...) ao chegar ---------- */
  function carregarLivro(t, codigo, pronto) {
    var chave = t + "/" + codigo, script;
    if (guardados[chave]) { pronto(guardados[chave]); return; }
    (esperando[chave] = esperando[chave] || []).push(pronto);
    if (esperando[chave].length > 1) return;
    script = doc.createElement("script");
    script.src = "assets/biblia/" + t + "/" + codigo + ".js";
    script.async = true;
    script.onerror = function () {
      var fila = esperando[chave] || [];
      delete esperando[chave];
      cada(fila, function (f) { f(null); });
    };
    doc.head.appendChild(script);
  }
  function livroChegou(t, codigo, capitulos, extras) {
    var chave = t + "/" + codigo, fila = esperando[chave] || [];
    guardados[chave] = { caps: capitulos, extras: extras || {} };
    delete esperando[chave];
    cada(fila, function (f) { f(guardados[chave]); });
  }

  /* ---------- YouVersion (só com a chave da igreja) ---------- */
  function pedirAoYouVersion(caminho) {
    return window.fetch(YOUVERSION + caminho, { headers: { "X-YVP-App-Key": chaveYV, "Accept": "application/json" } }).then(function (r) {
      if (r.status === 204) return null;
      if (!r.ok) { var erro = new Error("YouVersion " + r.status); erro.status = r.status; throw erro; }
      return r.json();
    });
  }
  function listarDoYouVersion(pagina, juntas, voltas) {
    return pedirAoYouVersion("/bibles?language_ranges[]=pt&page_size=99" + (pagina ? "&page_token=" + encodeURIComponent(pagina) : "")).then(function (r) {
      cada((r && r.data) || [], function (v) {
        if (!v || typeof v.id !== "number") return;
        juntas.push({ id: "yv" + v.id, yv: v.id, sigla: String(v.localized_abbreviation || v.abbreviation || v.id),
          nome: limparNomeDaApi(v.localized_title || v.title, v.abbreviation || v.id), livros: v.books || null,
          editora: String(v.publisher_name || "").trim(),
          linkVersao: String(v.youversion_deep_link || "").trim(),
          credito: String(v.copyright || v.promotional_content || "").trim() });
      });
      return r && r.next_page_token && voltas < 5 ? listarDoYouVersion(r.next_page_token, juntas, voltas + 1) : juntas;
    });
  }
  /* ---------- o que a própria API diz de cada tradução ----------
     “publisher_name” é a editora (o crédito oficial), e “youversion_deep_link” é a página da
     tradução. Os dois passam a ser usados no crédito e nos atalhos — deixando de depender
     apenas da lista fixa de assets/biblia/indice.js. */
  var infoDaApi = {};                        /* id do YouVersion → { editora, link } */

  function limparNomeDaApi(texto, sigla) {
    var nome = String(texto || sigla || "").trim();
    /* “localized_title” costuma chegar como “Português: Nome da tradução” */
    return nome.replace(/^(portuguese|portugu[êe]s(\s*\([^)]*\))?)\s*:\s*/i, "");
  }
  function guardarInfoDaApi(lista) {
    cada(lista, function (x) {
      if (x && x.yv) infoDaApi[x.yv] = { editora: x.editora || "", link: x.linkVersao || "" };
    });
  }
  function editoraDe(id) { return (infoDaApi[id] && infoDaApi[id].editora) || ""; }
  function linkDaVersao(id) { return (infoDaApi[id] && infoDaApi[id].link) || ("https://www.bible.com/pt/bible/" + id); }

  /* ---------- o índice da tradução: quais livros, capítulos e versículos ela tem ----------
     Vale pedir uma vez por tradução: há edições só do Novo Testamento, e livros com número de
     capítulos diferente do habitual. Com o índice, a lista de livros e de capítulos mostra
     exatamente o que existe naquela edição (em vez de supor o mesmo tamanho para todas). */
  function lerIndiceDoYouVersion(r) {
    var mapa = { livros: {}, direcao: (r && r.text_direction) || "ltr" }, livros = (r && r.books) || [];
    if (!livros.length) return null;
    cada(livros, function (b) {
      var registro;
      if (!b || !b.id) return;
      registro = { capitulos: (b.chapters || []).length, versiculos: {} };
      cada(b.chapters || [], function (c) {
        if (c && c.id != null) registro.versiculos[String(c.id)] = (c.verses || []).length;
      });
      mapa.livros[b.id] = registro;
    });
    return mapa;
  }
  function buscarIndice(t, depois) {
    if (!t || !t.yv || t.indice || t.indiceFalhou) { if (depois) depois(); return; }
    if (t.indiceEspera) { t.indiceEspera.push(depois); return; }
    t.indiceEspera = [depois];
    pedirAoYouVersion("/bibles/" + t.yv + "/index").then(function (r) {
      t.indice = lerIndiceDoYouVersion(r);
      if (!t.indice) t.indiceFalhou = true;
    })["catch"](function () { t.indiceFalhou = true; }).then(function () {
      var fila = t.indiceEspera || [];
      t.indiceEspera = null;
      cada(fila, function (f) { if (f) f(); });
    });
  }
  function capitulosDe(t, codigo) {
    if (t && t.indice && t.indice.livros[codigo] && t.indice.livros[codigo].capitulos) return t.indice.livros[codigo].capitulos;
    var info = livro(codigo);
    return info ? info[3] : 1;
  }

  /* O texto vem pronto do YouVersion. Por cuidado, fica só o que é texto: nada de programa, formulário ou moldura. */
  function limparHtml(html) {
    var caixa, proibidos, todos;
    if (!window.DOMParser) return esc(html);
    caixa = new window.DOMParser().parseFromString("<div>" + String(html) + "</div>", "text/html").body;
    proibidos = caixa.querySelectorAll("script,style,iframe,object,embed,link,meta,base,form,input,button,textarea,select,svg");
    cada(proibidos, function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
    todos = caixa.querySelectorAll("*");
    cada(todos, function (x) {
      var atributos = [].slice.call(x.attributes);
      cada(atributos, function (a) {
        if (/^on/i.test(a.name) || (/^(href|src|xlink:href)$/i.test(a.name) && /^\s*(javascript|data|vbscript):/i.test(a.value))) x.removeAttribute(a.name);
      });
    });
    return caixa.firstChild ? caixa.firstChild.innerHTML : "";
  }
  function estiloDoYouVersion() {
    if (doc.querySelector("link[data-biblia-yv]")) return;
    cada(["https://cdn.youversion.com/platform/1/bible.css", YOUVERSION + "/fonts/1/stylesheet?app_key=" + encodeURIComponent(chaveYV)], function (href) {
      var link = doc.createElement("link");
      link.rel = "stylesheet"; link.href = href; link.setAttribute("data-biblia-yv", "");
      doc.head.appendChild(link);
    });
  }

  /* ---------- última leitura, guardada no aparelho ---------- */
  function lembrar() {
    try { window.localStorage.setItem(CHAVE_GUARDADA, JSON.stringify({ t: estado.t, l: estado.l, c: estado.c, tam: estado.tam })); } catch (erro) {}
  }
  function lembrado() {
    try { return JSON.parse(window.localStorage.getItem(CHAVE_GUARDADA) || "null") || {}; } catch (erro) { return {}; }
  }

  /* ---------- endereço: biblia.html#JHN.3.16 (livro.capítulo.versículo) ---------- */
  function lerEndereco() {
    var m = /^#([1-3A-Z][A-Z0-9]{2})\.(\d{1,3})(?:\.(\d{1,3})(?:-(\d{1,3}))?)?$/.exec(String(window.location.hash || ""));
    var info = m && livro(m[1]), de, ate, lista = [];
    if (!info) return null;
    de = parseInt(m[3] || "0", 10); ate = parseInt(m[4] || m[3] || "0", 10);
    for (; de && de <= ate && lista.length < 60; de++) lista.push(de);
    return { l: m[1], c: Math.min(Math.max(parseInt(m[2], 10), 1), info[3]), v: lista };
  }
  function gravarEndereco() {
    try { window.history.replaceState(null, "", "#" + estado.l + "." + estado.c); } catch (erro) {}
  }

  /* ---------- “Ir para…”: entende “João 3:16”, “Jo 3.16”, “1 Co 13”, “salmo 23” ---------- */
  function procurarLivro(escrito) {
    var exato = String(escrito).toLowerCase().replace(/[\s.]/g, ""), solto = semAcento(exato), achado = null, i;
    var apelidos = { cantares: "SNG", cantaresdesalomao: "SNG", canticodoscanticos: "SNG", salmo: "PSA", atosdosapostolos: "ACT" };
    if (apelidos[solto]) return apelidos[solto];
    for (i = 0; i < LIVROS.length; i++) {                          /* igualzinho, com acento: “Jó” é Jó e “Jo” é João */
      if (LIVROS[i][2].toLowerCase() === exato || LIVROS[i][1].toLowerCase().replace(/\s/g, "") === exato) return LIVROS[i][0];
    }
    for (i = 0; i < LIVROS.length && !achado; i++) {
      if (semAcento(LIVROS[i][2]) === solto || semAcento(LIVROS[i][1]).replace(/\s/g, "") === solto) achado = LIVROS[i][0];
    }
    for (i = 0; i < LIVROS.length && !achado && solto.length >= 2; i++) {
      if (semAcento(LIVROS[i][1]).replace(/\s/g, "").indexOf(solto) === 0) achado = LIVROS[i][0];
    }
    return achado;
  }
  function entenderReferencia(escrito) {
    var m = /^\s*([1-3]?\s*[^\d\s:.,;-][^\d:,;]*?)\s*(\d{1,3})?(?:\s*[:.,]\s*(\d{1,3})(?:\s*[-–a]\s*(\d{1,3}))?)?\s*$/i.exec(String(escrito || ""));
    var codigo = m && procurarLivro(m[1]), info = codigo && livro(codigo), cap, de, ate, lista = [];
    if (!info) return null;
    cap = parseInt(m[2] || "1", 10);
    if (cap < 1 || cap > info[3]) return null;
    de = parseInt(m[3] || "0", 10); ate = parseInt(m[4] || m[3] || "0", 10);
    for (; de && de <= ate && lista.length < 60; de++) lista.push(de);
    return { l: codigo, c: cap, v: lista };
  }

  /* ---------- montagem da página ---------- */
  function referencia(versos) {
    var info = livro(estado.l), partes = [], i = 0, fim;
    var lista = versos.slice().sort(function (a, b) { return a - b; });
    while (i < lista.length) {
      fim = i;
      while (fim + 1 < lista.length && lista[fim + 1] === lista[fim] + 1) fim++;
      partes.push(fim > i ? lista[i] + "-" + lista[fim] : String(lista[i]));
      i = fim + 1;
    }
    return info[1] + " " + estado.c + (partes.length ? ":" + partes.join(", ") : "");
  }
  function preencherListas() {
    var t = traducao(estado.t), html = "", grupos = { at: "", nt: "" }, i, info, doSite = "", deFora = "";
    for (i = 0; i < LIVROS.length; i++) {
      if (temLivro(t, LIVROS[i][0])) grupos[LIVROS[i][4]] += '<option value="' + LIVROS[i][0] + '">' + esc(LIVROS[i][1]) + "</option>";
    }
    if (grupos.at) html += '<optgroup label="Antigo Testamento">' + grupos.at + "</optgroup>";
    if (grupos.nt) html += '<optgroup label="Novo Testamento">' + grupos.nt + "</optgroup>";
    el.livro.innerHTML = html;
    el.livro.value = estado.l;
    info = livro(estado.l);
    html = "";
    for (i = 1; i <= capitulosDe(t, estado.l); i++) html += '<option value="' + i + '">' + i + "</option>";
    el.capitulo.innerHTML = html;
    el.capitulo.value = String(estado.c);
    cada(traducoes, function (x) {
      var item = '<option value="' + esc(x.id) + '">' + esc(x.nome + " (" + x.sigla + ")" + (x.so === "nt" ? " — Novo Testamento" : "")) + "</option>";
      if (x.yv) deFora += item; else doSite += item;
    });
    el.traducao.innerHTML = deFora ? '<optgroup label="Guardadas no site">' + doSite + '</optgroup><optgroup label="Pelo YouVersion">' + deFora + "</optgroup>" : doSite;
    el.traducao.value = estado.t;
    botoesDasTraducoes();
  }
  /* As traduções aparecem como botões na própria barra. Se forem muitas (chave do YouVersion
     ligada), voltam a ser uma lista suspensa, que ocupa menos espaço. */
  var assinaturaDasTraducoes = "";
  function botoesDasTraducoes() {
    var muitas = traducoes.length > 8, html = "", assinatura = muitas ? "lista" : "botoes", i;
    if (!el.traducoes || !el.campoTraducao) return;
    for (i = 0; i < traducoes.length; i++) assinatura += "|" + traducoes[i].id;
    /* Os botões só são refeitos quando a lista de traduções muda: assim o foco do teclado
       não se perde a cada troca (o botão tocado continua sendo o mesmo elemento). */
    if (assinatura !== assinaturaDasTraducoes) {
      cada(traducoes, function (x) {
        html += '<button type="button" class="biblia-pill" data-traducao="' + esc(x.id) + '"' +
          ' aria-pressed="false"' +
          ' title="' + esc(x.nome + " (" + x.sigla + ")" + (x.so === "nt" ? " — Novo Testamento" : "")) + '">' +
          esc(x.nome) + " <small>" + esc(x.sigla) + "</small>" +
          (x.so === "nt" ? ' <small class="biblia-pill-nt">Novo Testamento</small>' : "") + "</button>";
      });
      el.traducoes.innerHTML = html;
      assinaturaDasTraducoes = assinatura;
    }
    el.campoTraducao.hidden = !muitas;
    el.traducoes.hidden = muitas;
    marcarTraducao();
  }
  function marcarTraducao() {
    if (!el.traducoes) return;
    cada(el.traducoes.querySelectorAll("[data-traducao]"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-traducao") === estado.t ? "true" : "false");
    });
  }
  /* Uma tradução do YouVersion que também está guardada no site (caso da BLT) mostra o selo da licença livre */
  function guardadaComSigla(sigla) {
    for (var i = 0; i < (B.traducoes || []).length; i++) if (B.traducoes[i].sigla === sigla) return B.traducoes[i];
    return null;
  }
  function atalhosDoYouVersion() {
    var html = "";
    cada(B.youversion || [], function (v) {
      var editora = editoraDe(v.id) || v.editora,
          aqui = guardadaComSigla(v.sigla),
          donde = editora ? "© " + editora : "© da editora (veja no YouVersion)",
          selo = aqui ? ' <span class="biblia-selo">também guardada aqui, com licença livre</span>' : "";
      html += '<li class="biblia-outra">' +
        '<a href="https://www.bible.com/pt/bible/' + v.id + "/" + estado.l + "." + estado.c + "." + encodeURIComponent(v.sigla) +
        '" target="_blank" rel="noopener" title="Abrir ' + esc(v.nome) + " no YouVersion, em outra aba\">" +
        esc(v.nome) + " <small>" + esc(v.sigla) + "</small></a>" +
        '<span class="biblia-lic">' + esc(donde) + ' · <a href="' + esc(linkDaVersao(v.id)) +
        '" target="_blank" rel="noopener">licença</a>' + selo + "</span></li>";
    });
    if (html && el.outras) el.outras.innerHTML = html;
    if (el.outrasOnde) el.outrasOnde.textContent = referencia([]);
    /* a quantidade citada no texto vem da própria lista, para não ficar desatualizada */
    cada(doc.querySelectorAll("[data-biblia-total]"), function (x) { x.textContent = String((B.youversion || []).length); });
  }
  function editoraDaSigla(sigla) {
    var lista = B.youversion || [];
    for (var i = 0; i < lista.length; i++) if (lista[i].sigla === sigla) return lista[i].editora || "";
    return "";
  }
  function creditos(t) {
    var html = "", dono;
    if (!t) return;
    if (t.yv) {
      dono = t.editora || editoraDaSigla(t.sigla) || editoraDe(t.yv);
      html = "<strong>" + esc(t.nome) + " (" + esc(t.sigla) + ")</strong> " + (dono ? "© " + esc(dono) + ". " : "") +
        esc(t.credito) + " Texto fornecido pela Plataforma YouVersion, com a licença da editora.";
    } else {
      html = "<strong>" + esc(t.nome) + " (" + esc(t.sigla) + ")</strong> " + esc(t.credito) + ' Licença: <a href="' + esc(t.licencaUrl) +
        '" target="_blank" rel="noopener">' + esc(t.licenca) + "</a>. " + esc(B.adaptacao || "");
    }
    el.credito.innerHTML = html;
  }
  function avisar(mensagem, comSaida) {
    el.texto.removeAttribute("data-yv-sdk"); el.texto.removeAttribute("data-slot");
    el.texto.innerHTML = '<p class="biblia-aviso">' + esc(mensagem) + "</p>" + (comSaida ? '<p class="biblia-aviso"><a class="btn btn-ghost" href="https://www.bible.com/pt/bible/' +
      ((B.youversion || [])[0] || { id: 1608 }).id + "/" + estado.l + "." + estado.c + '" target="_blank" rel="noopener">Abrir este capítulo no YouVersion</a></p>' : "");
  }
  function marcarEscolhidos() {
    cada(el.texto.querySelectorAll(".biblia-v"), function (p) {
      var n = parseInt(p.getAttribute("data-v"), 10);
      if (escolhidos.indexOf(n) !== -1) p.classList.add("is-sel"); else p.classList.remove("is-sel");
    });
    if (escolhidos.length) {
      el.acoesOnde.textContent = referencia(escolhidos);
      el.acoes.hidden = false;
    } else {
      el.acoes.hidden = true;
    }
  }
  function textoEscolhido() {
    var t = traducao(estado.t), dados = guardados[estado.t + "/" + estado.l], partes = [];
    var lista = escolhidos.slice().sort(function (a, b) { return a - b; });
    if (!dados) return "";
    cada(lista, function (n) { if (dados.caps[estado.c - 1][n - 1]) partes.push(dados.caps[estado.c - 1][n - 1]); });
    return "“" + partes.join(" ") + "”\n" + referencia(lista) + " (" + t.sigla + ")";
  }
  function irAoAlvo() {
    var primeiro = null;
    cada(alvo, function (n) {
      var p = el.texto.querySelector('[data-v="' + n + '"]') || el.texto.querySelector('[v="' + n + '"]');
      if (p) { p.classList.add("biblia-v--alvo"); primeiro = primeiro || p; }
    });
    if (primeiro && primeiro.scrollIntoView) { try { primeiro.scrollIntoView({ block: "center" }); } catch (erro) { primeiro.scrollIntoView(); } }
  }
  function mostrarDoSite(dados, numero) {
    var versos, extras, html = "", pars = {}, i;
    if (numero !== pedido) return;
    if (!dados) { avisar("Não consegui abrir este livro agora. Confira a internet e tente de novo.", true); return; }
    versos = dados.caps[estado.c - 1] || [];
    extras = dados.extras || {};
    cada((extras.p || {})[estado.c] || [], function (n) { pars[n] = true; });
    if ((extras.d || {})[estado.c]) html += '<p class="biblia-d">' + esc(extras.d[estado.c]) + "</p>";
    for (i = 0; i < versos.length; i++) {
      if (!versos[i]) {
        html += '<p class="biblia-fora"><sup class="biblia-n">' + (i + 1) + "</sup> — <small>este versículo não consta nesta tradução</small></p>";
      } else {
        html += '<p class="biblia-v' + (pars[i + 1] ? " biblia-v--par" : "") + '" data-v="' + (i + 1) + '"><sup class="biblia-n">' + (i + 1) + "</sup>" + esc(versos[i]) + "</p>";
      }
    }
    el.texto.removeAttribute("data-yv-sdk"); el.texto.removeAttribute("data-slot");
    el.texto.innerHTML = html;
    el.texto.classList.add("biblia-texto--toque");
    marcarEscolhidos();
    irAoAlvo();
  }
  function mostrarDoYouVersion(t, numero) {
    el.texto.classList.remove("biblia-texto--toque");
    pedirAoYouVersion("/bibles/" + t.yv + "/passages/" + estado.l + "." + estado.c + "?format=html&include_headings=true&include_notes=false").then(function (r) {
      if (numero !== pedido) return;
      if (!r || !r.content) { avisar("Este capítulo veio vazio do YouVersion.", true); return; }
      estiloDoYouVersion();
      el.texto.setAttribute("data-yv-sdk", ""); el.texto.setAttribute("data-slot", "yv-bible-renderer");
      el.texto.innerHTML = limparHtml(r.content);
      irAoAlvo();
    })["catch"](function (erro) {
      if (numero !== pedido) return;
      avisar(erro && erro.status === 401 ? "O YouVersion não aceitou a chave do site. Confira a chave em assets/site-data.js."
        : erro && erro.status === 403 ? "Esta tradução ainda não está liberada para o site: falta aceitar a licença dela no painel da Plataforma YouVersion."
        : erro && erro.status === 404 ? "Este capítulo não existe nesta tradução."
        : "Não consegui buscar este capítulo no YouVersion agora. Tente de novo em instantes, ou escolha uma tradução guardada no site.", true);
    });
  }
  function mostrar() {
    var t = traducao(estado.t), info, numero;
    if (!t) { estado.t = traducoes[0].id; t = traducoes[0]; }
    if (!temLivro(t, estado.l)) {                                   /* ex.: tradução só com o Novo Testamento */
      estado.l = temLivro(t, "JHN") ? "JHN" : (function () { for (var i = 0; i < LIVROS.length; i++) if (temLivro(t, LIVROS[i][0])) return LIVROS[i][0]; return "JHN"; })();
      estado.c = 1; alvo = [];
    }
    /* tradução nova do YouVersion: o índice (livros e capítulos que ela realmente tem) vem antes */
    if (t.yv && !t.indice && !t.indiceFalhou) {
      el.texto.innerHTML = '<p class="biblia-aviso">Preparando esta tradução…</p>';
      buscarIndice(t, function () { if (traducao(estado.t) === t) mostrar(); });
      return;
    }
    info = livro(estado.l);
    estado.c = Math.min(Math.max(estado.c, 1), capitulosDe(t, estado.l));
    escolhidos = [];
    numero = ++pedido;
    preencherListas();
    el.titulo.textContent = info[1] + " " + estado.c;
    el.anterior.disabled = !vizinho(-1);
    el.proximo.disabled = !vizinho(1);
    if (t.indice) el.texto.setAttribute("dir", t.indice.direcao === "rtl" ? "rtl" : "ltr");
    else el.texto.removeAttribute("dir");
    el.texto.innerHTML = '<p class="biblia-aviso">Abrindo ' + esc(info[1] + " " + estado.c) + "…</p>";
    el.acoes.hidden = true;
    creditos(t);
    atalhosDoYouVersion();
    lembrar();
    gravarEndereco();
    if (t.yv) mostrarDoYouVersion(t, numero);
    else carregarLivro(t.id, estado.l, function (dados) { mostrarDoSite(dados, numero); });
  }
  /* capítulo anterior (-1) ou seguinte (+1), passando de um livro para o outro */
  function vizinho(passo) {
    var t = traducao(estado.t), i, info = livro(estado.l);
    if (estado.c + passo >= 1 && estado.c + passo <= capitulosDe(t, estado.l)) return { l: estado.l, c: estado.c + passo };
    for (i = LIVROS.indexOf(info) + passo; i >= 0 && i < LIVROS.length; i += passo) {
      if (temLivro(t, LIVROS[i][0])) return { l: LIVROS[i][0], c: passo > 0 ? 1 : capitulosDe(t, LIVROS[i][0]) };
    }
    return null;
  }
  function irPara(onde, subir) {
    estado.l = onde.l; estado.c = onde.c; alvo = onde.v || [];
    mostrar();
    if (subir && !alvo.length && el.titulo.scrollIntoView) el.titulo.scrollIntoView();
  }
  function copiar(textoParaCopiar, feito) {
    var area;
    if (window.navigator.clipboard && window.navigator.clipboard.writeText) {
      window.navigator.clipboard.writeText(textoParaCopiar).then(feito, function () {});
      return;
    }
    area = doc.createElement("textarea");
    area.value = textoParaCopiar; area.setAttribute("readonly", ""); area.style.position = "fixed"; area.style.opacity = "0";
    doc.body.appendChild(area); area.select();
    try { if (doc.execCommand("copy")) feito(); } catch (erro) {}
    doc.body.removeChild(area);
  }

  function ligar() {
    el.livro.addEventListener("change", function () { irPara({ l: el.livro.value, c: 1 }); });
    el.capitulo.addEventListener("change", function () { irPara({ l: estado.l, c: parseInt(el.capitulo.value, 10) }); });
    el.traducao.addEventListener("change", function () { estado.t = el.traducao.value; alvo = []; mostrar(); marcarTraducao(); });
    if (el.traducoes) el.traducoes.addEventListener("click", function (ev) {
      var b = ev.target.closest && ev.target.closest("[data-traducao]");
      if (!b) return;
      var id = b.getAttribute("data-traducao");
      if (id === estado.t) return;
      estado.t = id; el.traducao.value = id; alvo = []; mostrar(); marcarTraducao();
    });
    el.anterior.addEventListener("click", function () { var v = vizinho(-1); if (v) irPara(v, true); });
    el.proximo.addEventListener("click", function () { var v = vizinho(1); if (v) irPara(v, true); });
    cada([[el.menor, -1], [el.maior, 1]], function (par) {
      par[0].addEventListener("click", function () {
        var i = Math.min(Math.max(TAMANHOS.indexOf(estado.tam) + par[1], 0), TAMANHOS.length - 1);
        estado.tam = TAMANHOS[i < 0 ? 1 : i];
        el.texto.style.setProperty("--biblia-letra", String(estado.tam));
        lembrar();
      });
    });
    el.ir.addEventListener("submit", function (ev) {
      var onde = entenderReferencia(el.irCampo.value);
      ev.preventDefault();
      if (!onde || !temLivro(traducao(estado.t), onde.l)) {
        el.irAviso.textContent = onde ? "Esse livro não faz parte desta tradução." : "Não encontrei. Escreva, por exemplo: João 3:16";
        return;
      }
      el.irAviso.textContent = "";
      el.irCampo.value = "";
      irPara(onde, true);
    });
    el.texto.addEventListener("click", function (ev) {
      var p = ev.target, n, onde;
      while (p && p !== el.texto && !(p.className && /(^|\s)biblia-v(\s|$)/.test(p.className))) p = p.parentNode;
      if (!p || p === el.texto) return;
      n = parseInt(p.getAttribute("data-v"), 10);
      onde = escolhidos.indexOf(n);
      if (onde === -1) escolhidos.push(n); else escolhidos.splice(onde, 1);
      marcarEscolhidos();
    });
    el.copiar.addEventListener("click", function () {
      var rotulo = el.copiar.textContent;
      copiar(textoEscolhido(), function () {
        el.copiar.textContent = "Copiado!";
        window.setTimeout(function () { el.copiar.textContent = rotulo; }, 1800);
      });
    });
    el.enviar.addEventListener("click", function () {
      var mensagem = textoEscolhido();
      if (window.navigator.share) { window.navigator.share({ text: mensagem })["catch"](function () {}); return; }
      window.open("https://wa.me/?text=" + encodeURIComponent(mensagem), "_blank", "noopener");
    });
    el.limpar.addEventListener("click", function () { escolhidos = []; marcarEscolhidos(); });
    window.addEventListener("hashchange", function () {
      var onde = lerEndereco();
      if (onde && (onde.l !== estado.l || onde.c !== estado.c || onde.v.length)) irPara(onde);
    });
  }

  /* Chamado pelo app.js quando a página já está montada (cabeçalho, rodapé…). */
  function iniciar(opcoes) {
    var ids = { barra: "biblia-barra", livro: "biblia-livro", capitulo: "biblia-capitulo", traducao: "biblia-traducao",
      traducoes: "biblia-traducoes", campoTraducao: "biblia-campo-traducao", menor: "biblia-menor",
      maior: "biblia-maior", ir: "biblia-ir", irCampo: "biblia-ir-campo", irAviso: "biblia-ir-aviso", titulo: "biblia-titulo", texto: "biblia-texto",
      credito: "biblia-credito", anterior: "biblia-anterior", proximo: "biblia-proximo", passos: "biblia-passos", acoes: "biblia-acoes",
      acoesOnde: "biblia-acoes-onde", copiar: "biblia-copiar", enviar: "biblia-enviar", limpar: "biblia-limpar", outras: "biblia-outras",
      outrasOnde: "biblia-outras-onde" };
    var nome, antes, daPagina, falta = false;
    for (nome in ids) if (Object.prototype.hasOwnProperty.call(ids, nome)) { el[nome] = doc.getElementById(ids[nome]); if (!el[nome]) falta = true; }
    if (falta || !LIVROS.length || !(B.traducoes || []).length || (opcoes && opcoes.estatico)) return;

    atalhosDoYouVersion();
    if (window.__JC_ARQUIVO_UNICO) {             /* no arquivo único não há a pasta assets/biblia ao lado */
      el.texto.innerHTML = '<p class="biblia-aviso">A leitura da Bíblia funciona no site publicado. Este arquivo é uma cópia do site para conferência e não leva o texto bíblico junto.</p>';
      return;
    }

    cada(B.traducoes, function (t) { traducoes.push(t); });
    antes = lembrado();
    daPagina = lerEndereco();
    estado.t = traducao(antes.t) ? antes.t : traducoes[0].id;
    estado.tam = TAMANHOS.indexOf(antes.tam) !== -1 ? antes.tam : 1;
    if (daPagina) { estado.l = daPagina.l; estado.c = daPagina.c; alvo = daPagina.v; }
    else if (livro(antes.l)) { estado.l = antes.l; estado.c = parseInt(antes.c, 10) || 1; }
    el.texto.style.setProperty("--biblia-letra", String(estado.tam));
    el.barra.hidden = false; el.ir.hidden = false; el.passos.hidden = false;
    ligar();
    mostrar();

    /* Traduções do YouVersion: só quando a igreja tem a chave da Plataforma YouVersion */
    chaveYV = String((opcoes && opcoes.chaveYouVersion) || "").trim();
    if (!chaveYV || typeof window.fetch !== "function") return;
    listarDoYouVersion("", [], 0).then(function (lista) {
      if (!lista.length) return;
      guardarInfoDaApi(lista);
      cada(lista, function (t) { if (!traducao(t.id)) traducoes.push(t); });
      if (traducao(antes.t) && antes.t !== estado.t && !daPagina) { estado.t = antes.t; mostrar(); }
      else preencherListas();
    })["catch"](function () {});                 /* sem resposta do YouVersion: ficam as traduções guardadas no site */
  }

  window.JC_BIBLIA = { livro: livroChegou, iniciar: iniciar, entender: entenderReferencia, limpar: limparHtml };
})();

/* Service worker: permite instalar o site como app e abrir offline as páginas já visitadas.
   Regras:
     - páginas (navegação): sempre tenta a internet primeiro; offline usa a cópia guardada;
     - texto do site (html, css, js, dados): também vem da internet primeiro — assim uma alteração
       aparece na visita seguinte, sem ficar presa em cópia velha;
     - imagens e fontes: mostra a cópia guardada e atualiza em segundo plano (abre mais rápido);
     - /api/… e outros endereços: não passam por aqui (a resposta é sempre a do servidor, sem cache velho).
   Ao trocar o nome de CACHE, as cópias antigas são apagadas na próxima visita. */
var CACHE = "jardim-v66";

/* Só arquivos que existem no site. Se um deles faltar, o service worker instala
   mesmo assim (o que faltar simplesmente não fica disponível offline). */
var ESSENCIAIS = [
  "index.html",
  "assets/styles.css",
  "assets/app.js",
  "assets/analytics.js",
  "assets/site-data.js",
  "assets/videos-data.js",
  "assets/versiculos-data.js",
  "assets/biblia.js",
  "assets/biblia/indice.js",
  "assets/fonts/montserrat.woff2",
  "assets/logo-branco.png",
  "assets/simbolo-claro.png",
  "assets/favicon.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ESSENCIAIS.map(function (url) {
      return c.add(new Request(url, { cache: "reload" }))["catch"](function () { /* arquivo ausente: segue sem ele */ });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.filter(function (n) { return n !== CACHE; }).map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function guardar(pedido, resposta) {
  if (!resposta || !resposta.ok) return;
  var copia = resposta.clone();
  caches.open(CACHE).then(function (c) { return c.put(pedido, copia); })["catch"](function () {});
}

self.addEventListener("fetch", function (e) {
  var pedido = e.request;
  if (pedido.method !== "GET") return;

  var endereco;
  try { endereco = new URL(pedido.url); } catch (erro) { return; }
  if (endereco.origin !== self.location.origin) return;          /* YouTube, Maps, capas externas: o navegador cuida */
  if (endereco.pathname.indexOf("/api/") !== -1) return;        /* respostas do servidor: nunca servir do cache */

  /* Página aberta pelo visitante: internet primeiro, cópia guardada só se estiver offline. */
  if (pedido.mode === "navigate") {
    e.respondWith(
      fetch(pedido).then(function (resposta) {
        guardar(pedido, resposta);
        return resposta;
      })["catch"](function () {
        return caches.match(pedido).then(function (guardada) {
          return guardada || caches.match("index.html");
        });
      })
    );
    return;
  }

  /* Texto (css, js, dados): internet primeiro — o que você mudou no site aparece já na
     próxima visita. Sem internet, usa a cópia guardada. */
  if (/\.(html|css|js|json|webmanifest)$/i.test(endereco.pathname)) {
    e.respondWith(
      fetch(pedido).then(function (resposta) {
        guardar(pedido, resposta);
        return resposta;
      })["catch"](function () {
        return caches.match(pedido).then(function (guardada) {
          return guardada || new Response("", { status: 504, statusText: "Sem conexão" });
        });
      })
    );
    return;
  }

  /* Demais arquivos (fotos, fontes): entrega a cópia guardada na hora e busca a versão nova
     para a próxima visita. */
  e.respondWith(
    caches.match(pedido).then(function (guardada) {
      if (guardada) {
        fetch(pedido).then(function (resposta) { guardar(pedido, resposta); })["catch"](function () {});
        return guardada;
      }
      return fetch(pedido).then(function (resposta) {
        guardar(pedido, resposta);
        return resposta;
      })["catch"](function () {
        return new Response("", { status: 504, statusText: "Sem conexão" });
      });
    })
  );
});

/* =========================================================
   ARQUIVO ÚNICO — parte 1 de 2: roda ANTES do app.js do site.

   No arquivo único as imagens ficam dentro da própria página. Este trecho
   anota quais são, para que o cabeçalho, o rodapé e os vídeos (montados
   pelo app.js) usem a imagem que já está aqui, em vez de procurar um
   arquivo "assets/…" que não existe ao lado deste arquivo.
   ========================================================= */
(function (w, d) {
  "use strict";
  var tem = Object.prototype.hasOwnProperty;
  var embutidas = {};                       // "assets/logo-branco.png" → imagem embutida
  var imgs = d.querySelectorAll("img[data-asset]");
  for (var i = 0; i < imgs.length; i++) {
    embutidas[imgs[i].getAttribute("data-asset")] = imgs[i].getAttribute("src");
  }
  w.__jcImagens = embutidas;
  /* Avisa o app.js de que este é o arquivo único: nele nada é buscado na internet,
     e os vídeos são sempre os da cópia que veio dentro do arquivo. */
  w.__JC_ARQUIVO_UNICO = true;

  // Nos dados do site (SITE_DATA), troca o caminho da imagem pela imagem embutida.
  function trocar(obj, nivel) {
    if (!obj || typeof obj !== "object" || nivel > 8) return;
    for (var chave in obj) {
      if (!tem.call(obj, chave)) continue;
      if (typeof obj[chave] === "string") {
        var caminho = obj[chave].replace(/^\.\//, "");
        if (tem.call(embutidas, caminho)) obj[chave] = embutidas[caminho];
      } else {
        trocar(obj[chave], nivel + 1);
      }
    }
  }
  // vale para todos os dados do site: SITE_DATA (logo…), SITE_VIDEOS (capas dos vídeos)…
  for (var nome in w) {
    if (/^SITE_[A-Z_]+$/.test(nome)) trocar(w[nome], 0);
  }
})(window, document);

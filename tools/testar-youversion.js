/* Teste do caminho “Pelo YouVersion” do leitor, com a API simulada.

   Por que existe: esse caminho só roda quando a igreja cola a chave da Plataforma YouVersion,
   então não dá para testá-lo de verdade sem uma chave. Aqui a resposta da API é inventada —
   com os mesmos campos da documentação (publisher_name, youversion_deep_link, books, index) —
   e o programa confere se o leitor usa cada um deles.

   Uso (na pasta do site):  npm install jsdom   (uma vez só)   e depois   node tools/testar-youversion.js */
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require("jsdom")); }
catch (e) { console.error("Falta o pacote jsdom. Na pasta do site, rode:  npm install jsdom"); process.exit(2); }

const path = require("path");
const { spawn } = require("child_process");
const ROOT = path.resolve(__dirname, "..");

let falhas = 0;
function conferir(condicao, rotulo) {
  if (condicao) console.log("   ok — " + rotulo);
  else { console.log("   FALHOU — " + rotulo); falhas++; }
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── A API de mentira: campos iguais aos da documentação ─────────────────────────── */
const BIBLIAS = {
  data: [
    { id: 1608, abbreviation: "ARA", localized_abbreviation: "ARA", title: "Almeida Revista e Atualizada",
      localized_title: "Português: Almeida Revista e Atualizada", publisher_name: "Sociedade Bíblica do Brasil",
      copyright: "© 1993 Sociedade Bíblica do Brasil", youversion_deep_link: "https://www.bible.com/versions/1608",
      language_tag: "pt", books: ["GEN", "EXO", "JHN", "PSA"] },
    { id: 9002, abbreviation: "TNT", localized_abbreviation: "TNT", title: "Tradução de Teste (só Novo Testamento)",
      localized_title: "Tradução de Teste (só Novo Testamento)", publisher_name: "Editora de Teste",
      copyright: "© 2099 Editora de Teste", youversion_deep_link: "https://www.bible.com/versions/9002",
      language_tag: "pt", books: ["JHN"] }
  ],
  next_page_token: "", total_size: 2
};

function livro(id, capitulos) {
  return { id, title: id, chapters: capitulos.map((n, i) => ({
    id: String(i + 1), passage_id: id + "." + (i + 1), title: String(i + 1),
    verses: Array.from({ length: n }, (_, v) => ({ id: String(v + 1), passage_id: id + "." + (i + 1) + "." + (v + 1) }))
  })) };
}
const INDICES = {
  1608: { text_direction: "ltr", books: [livro("GEN", [2, 1, 1]), livro("EXO", [1]), livro("JHN", [2, 1]), livro("PSA", [1])] },
  9002: { text_direction: "ltr", books: [livro("JHN", [1])] }
};
const PASSAGENS = {
  1608: { "JHN.1": "<p>No princípio era aquele que é a Palavra, e ele estava com Deus.</p>",
          "GEN.1": "<p>No princípio, Deus criou os céus e a terra.</p>" },
  9002: {}
};

const resposta = (corpo, status) => ({ ok: (status || 200) === 200, status: status || 200, json: () => Promise.resolve(corpo) });
function fetchFalso(endereco) {
  const u = String(endereco);
  if (!/^https?:/.test(u)) return Promise.resolve(resposta({}, 404));        /* api/videos: fica com a cópia */
  if (/^https:\/\/api\.youversion\.com\/v1\/bibles\?/.test(u)) return Promise.resolve(resposta(BIBLIAS));
  let m = /\/bibles\/(\d+)\/index$/.exec(u);
  if (m) return Promise.resolve(resposta(INDICES[m[1]] || {}));
  m = /\/bibles\/(\d+)\/passages\/([A-Z0-9]+)\.(\d+)/.exec(u);
  if (m) {
    const chave = m[2] + "." + m[3], conteudo = (PASSAGENS[m[1]] || {})[chave];
    return Promise.resolve(conteudo ? resposta({ id: chave, content: conteudo, reference: chave }) : resposta({ message: "not licensed" }, 403));
  }
  return Promise.resolve(resposta({}, 404));
}

/* Põe uma chave de teste antes de o site-data.js rodar: o valor é interceptado na hora em
   que o arquivo do site o define, sem precisar mexer nos arquivos de verdade. */
const SCRIPT_DA_CHAVE = '<script>/* chave de teste */ (function () {' +
  'var real; Object.defineProperty(window, "SITE_DATA", { configurable: true, ' +
  'get: function () { return real; }, ' +
  'set: function (v) { if (v && v.youversion) v.youversion.chave = "CHAVE-DE-TESTE"; real = v; } });' +
  '})();</script>';
function comChaveDeTeste(html) {
  return html.replace(/(<script src="assets\/site-data\.js" defer><\/script>)/i, SCRIPT_DA_CHAVE + "$1");
}

function subirServidor() {
  return new Promise((resolve, reject) => {
    let tentativas = 0;
    const tentar = () => {
      const porta = 8500 + Math.floor(Math.random() * 300);
      const proc = spawn(process.execPath, [path.join(__dirname, "servidor-local.js"), String(porta)], { cwd: ROOT });
      let saida = "", encerrado = false;
      const parar = () => { if (!encerrado) { encerrado = true; proc.kill(); } };
      proc.stdout.on("data", (d) => { saida += d; if (/Site em/.test(saida)) resolve({ porta, parar }); });
      proc.stderr.on("data", (d) => { saida += d; });
      proc.on("exit", () => {
        encerrado = true;
        if (/EADDRINUSE/.test(saida) && tentativas++ < 5) return tentar();
        reject(new Error("O servidor local não subiu: " + saida.trim()));
      });
      setTimeout(() => { if (!/Site em/.test(saida)) { parar(); reject(new Error("O servidor local demorou a subir.")); } }, 10000);
    };
    tentar();
  });
}

(async () => {
  const servidor = await subirServidor();
  const erros = [];
  try {
    console.log("▶ biblia.html com a chave do YouVersion (API simulada)");
    const base = "http://127.0.0.1:" + servidor.porta;
    const html = await (await fetch(base + "/biblia.html")).text();
    conferir(/chave: ""/.test(comChaveDeTeste(html)) === false, "a página de teste recebe a chave antes do site-data.js");
    /* o CSS do YouVersion não é carregado aqui (sem internet); os avisos dele não interessam ao teste */
    const console_ = new VirtualConsole();
    console_.on("jsdomError", (e) => { if (!/Could not load (link|script)/.test(e.message)) console.log("   (jsdom) " + e.message); });
    const dom = new JSDOM(comChaveDeTeste(html), {
      url: base + "/biblia.html", runScripts: "dangerously", resources: "usable", pretendToBeVisual: true,
      virtualConsole: console_, beforeParse(w) { w.fetch = fetchFalso; }
    });
    const w = dom.window, d = w.document;
    w.addEventListener("error", (e) => erros.push(e.message));
    await new Promise((r) => w.addEventListener("load", r, { once: true }));
    await espera(1500);                                   // a lista de traduções chega aqui

    const texto = () => (d.getElementById("biblia-texto").textContent || "").replace(/\s+/g, " ").trim();
    const pilula = (id) => d.querySelector('[data-traducao="' + id + '"]');
    const tocar = (el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));

    // 1) as traduções da API entram na barra, com o nome sem o prefixo de idioma
    conferir(!!pilula("yv1608") && !!pilula("yv9002"), "as duas traduções da API aparecem na barra");
    conferir(/Almeida Revista e Atualizada/.test(pilula("yv1608").textContent) && !/Português:/.test(pilula("yv1608").textContent),
      "o nome vem de localized_title, sem o prefixo “Português:”");

    // 2) escolher uma tradução do YouVersion: o índice dela manda na lista de livros
    tocar(pilula("yv1608"));
    await espera(900);
    const livros = [...d.querySelectorAll("#biblia-livro option")].map((o) => o.value);
    conferir(livros.slice().sort().join(",") === "EXO,GEN,JHN,PSA" && livros.length === 4 && livros[0] === "GEN" && livros[1] === "EXO",
      "a lista de livros vem de books/index da tradução, na ordem da Bíblia (" + livros.length + ": " + livros.join(", ") + ")");
    conferir(/No princípio era aquele que é a Palavra/.test(texto()), "o capítulo aparece com o texto que a API mandou");

    // 3) os capítulos vêm do índice (o Gênesis do site tem 50; nesta tradução de teste tem 3)
    const seloLivro = d.getElementById("biblia-livro");
    seloLivro.value = "GEN"; seloLivro.dispatchEvent(new w.Event("change", { bubbles: true }));
    await espera(900);
    const capitulos = d.querySelectorAll("#biblia-capitulo option").length;
    conferir(capitulos === 3, "os capítulos vêm do índice da tradução (Gênesis com 3, e não os 50 do site)");
    conferir(/No princípio, Deus criou os céus e a terra/.test(texto()), "o capítulo pedido é o que aparece");
    conferir(d.getElementById("biblia-texto").getAttribute("dir") === "ltr", "o leitor respeita o sentido do texto (dir)");

    // 4) crédito e atalho de licença usam o que a API manda
    const credito = d.getElementById("biblia-credito").textContent;
    conferir(/Sociedade Bíblica do Brasil/.test(credito) && /©1993|© 1993/.test(credito) && /Plataforma YouVersion/.test(credito),
      "o crédito mostra a editora (publisher_name) e o © da API");
    conferir(!!d.querySelector('#biblia-outras a[href="https://www.bible.com/versions/1608"]'),
      "o link da licença usa o youversion_deep_link oficial");

    // 5) tradução sem a licença aceita: aviso claro, sem quebrar a página
    tocar(pilula("yv9002"));
    await espera(1100);
    const livrosNT = [...d.querySelectorAll("#biblia-livro option")].map((o) => o.value);
    conferir(livrosNT.join(",") === "JHN", "edição só do Novo Testamento mostra só os livros que tem");
    conferir(/falta aceitar a licença/.test(texto()), "licença não aceita (403): o leitor avisa em vez de ficar em branco");

    // 6) a página continua inteira (as traduções guardadas no site seguem funcionando)
    tocar(d.querySelector('[data-traducao="nbv"]'));
    await espera(900);
    conferir(/No princípio era aquele que é a Palavra/.test(texto()) && d.querySelectorAll("#biblia-livro option").length === 66,
      "voltar para a NBV devolve os 66 livros guardados no site");
    conferir(erros.length === 0, "nenhum erro de script" + (erros.length ? ": " + erros.join(" | ") : ""));
    w.close();
  } catch (erro) {
    console.error("   ERRO — " + erro.message);
    falhas++;
  } finally {
    servidor.parar();
  }
  console.log(falhas ? "\n❌ YOUVERSION COM PROBLEMAS — " + falhas + " conferência(s) falharam" : "\n✅ YOUVERSION TUDO OK");
  process.exit(falhas ? 1 : 0);
})();

/* Teste da Bíblia do site: sobe o servidor local, abre biblia.html num navegador simulado (jsdom)
   e confere o leitor de verdade — os livros, as traduções guardadas, os atalhos para o YouVersion
   (com o nome da editora e o link da licença) e o texto dos capítulos.

   Uso (na pasta do site):  npm install jsdom   (uma vez só)   e depois   node tools/testar-biblia.js
   Funciona em qualquer pasta: o site é procurado ao lado da pasta tools/. */
let JSDOM;
try { ({ JSDOM } = require("jsdom")); }
catch (e) { console.error("Falta o pacote jsdom. Na pasta do site, rode:  npm install jsdom"); process.exit(2); }

const path = require("path");
const { spawn } = require("child_process");
const ROOT = path.resolve(__dirname, "..");            // pasta do site (a que contém a pasta tools)

let falhas = 0;
function conferir(condicao, rotulo) {
  if (condicao) console.log("   ok — " + rotulo);
  else { console.log("   FALHOU — " + rotulo); falhas++; }
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/* Sobe tools/servidor-local.js numa porta livre e devolve { porta, parar } */
function subirServidor() {
  return new Promise((resolve, reject) => {
    let tentativas = 0;
    const tentar = () => {
      const porta = 8200 + Math.floor(Math.random() * 300);
      const proc = spawn(process.execPath, [path.join(__dirname, "servidor-local.js"), String(porta)], { cwd: ROOT });
      let saida = "", encerrado = false;
      const parar = () => { if (!encerrado) { encerrado = true; proc.kill(); } };
      proc.stdout.on("data", (d) => {
        saida += d;
        if (/Site em/.test(saida)) resolve({ porta, parar });
      });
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
  const base = "http://127.0.0.1:" + servidor.porta;
  const erros = [];
  try {
    console.log("▶ biblia.html (servidor local na porta " + servidor.porta + ")");
    const dom = await JSDOM.fromURL(base + "/biblia.html", {
      runScripts: "dangerously", resources: "usable", pretendToBeVisual: true
    });
    const w = dom.window, d = w.document;
    w.addEventListener("error", (e) => erros.push(e.message));
    await new Promise((r) => w.addEventListener("load", r, { once: true }));
    await espera(2000);                                  // tempo dos scripts que carregam o capítulo

    const texto = () => (d.getElementById("biblia-texto").textContent || "").replace(/\s+/g, " ").trim();
    const indice = w.SITE_BIBLIA || {};
    const guardadas = (indice.traducoes || []).map((t) => t.sigla);
    const doYouVersion = indice.youversion || [];

    // 1) o que já funcionava não pode mudar
    conferir((indice.livros || []).length === 66, "66 livros na lista");
    conferir(guardadas.join(", ") === "NBV, BLT", "traduções guardadas no site: NBV e BLT (sem mudanças)");
    const opcoes = [...d.querySelectorAll("#biblia-traducao option")];
    conferir(opcoes.length === guardadas.length, "o seletor mostra só as traduções guardadas quando não há chave do YouVersion (" + opcoes.length + ")");
    conferir(/No princípio era aquele que é a Palavra/.test(texto()), "João 1 abre com o texto da NBV");
    conferir(d.querySelectorAll("#biblia-livro option").length === 66, "os 66 livros aparecem no seletor de livros");

    // as traduções ficam na própria barra, como botões — não escondidas numa lista
    const pilulas = [...d.querySelectorAll("#biblia-traducoes .biblia-pill")];
    conferir(pilulas.length === guardadas.length, "as traduções aparecem em botões na barra do leitor (" + pilulas.length + ")");
    conferir(pilulas[0].getAttribute("aria-pressed") === "true" && /NBV/.test(pilulas[0].textContent), "o botão da NBV começa marcado como a tradução em uso");
    conferir(pilulas.some((b) => /Bíblia Livre Para Todos/.test(b.textContent) && /Novo Testamento/.test(b.textContent)),
      "o botão da BLT avisa que é só o Novo Testamento");
    conferir(d.getElementById("biblia-campo-traducao").hidden === true, "com poucas traduções, a lista suspensa fica escondida");
    const botaoBLT = pilulas.find((b) => /BLT/.test(b.textContent));
    botaoBLT.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    await espera(700);
    conferir(/No começo, aquele que é a Palavra/.test(texto()), "um toque no botão da BLT troca o texto na hora");
    conferir(botaoBLT.getAttribute("aria-pressed") === "true" && pilulas[0].getAttribute("aria-pressed") === "false", "o botão escolhido fica marcado e o outro não");
    conferir(/Bíblia Livre Para Todos/.test(d.querySelector("#biblia-credito").textContent), "o crédito abaixo do texto passa a ser o da BLT");
    pilulas[0].dispatchEvent(new w.MouseEvent("click", { bubbles: true }));      /* volta para a NBV */
    await espera(700);
    conferir(/No princípio era aquele que é a Palavra/.test(texto()) && pilulas[0].getAttribute("aria-pressed") === "true", "dá para voltar para a NBV pelo botão");

    // 2) os atalhos para o YouVersion, agora com licença
    conferir(doYouVersion.length === 18, "18 traduções em português do Brasil listadas (" + doYouVersion.length + ")");
    const itens = [...d.querySelectorAll("#biblia-outras .biblia-outra")];
    conferir(itens.length === 18, "as 18 aparecem na seção “Outras traduções” (" + itens.length + ")");
    const semEditora = doYouVersion.filter((v) => !v.editora).map((v) => v.sigla);
    conferir(itens.every((li) => {
      const a = li.querySelector("a[href]"), lic = li.querySelector(".biblia-lic");
      return a && /^https:\/\/www\.bible\.com\/pt\/bible\/\d+\/JHN\.1\./.test(a.getAttribute("href")) && lic && lic.textContent.trim().length > 3;
    }), "cada atalho abre João 1 no YouVersion e traz a editora com o link da licença");
    conferir(itens.every((li) => {
      const lic = li.querySelector(".biblia-lic a[href]");
      return lic && /^https:\/\/www\.bible\.com\/pt\/bible\/\d+$/.test(lic.getAttribute("href"));
    }), "cada item tem o link “licença” para a página da tradução no YouVersion");
    conferir(semEditora.length === 0 || itens.some((li) => /© da editora/.test(li.textContent)),
      "tradução sem editora identificada mostra “© da editora” (" + (semEditora.join(", ") || "nenhuma") + ")");
    const totais = [...d.querySelectorAll("[data-biblia-total]")];
    conferir(totais.length >= 2 && totais.every((x) => x.textContent === "18"), "a quantidade citada no texto acompanha a lista (" + totais.map((x) => x.textContent).join(", ") + ")");
    const selo = [...d.querySelectorAll("#biblia-outras .biblia-selo")];
    conferir(selo.length === 1 && /também guardada aqui/.test(selo[0].textContent), "a BLT traz o selo de “também guardada aqui, com licença livre”");
    conferir(d.querySelectorAll("#biblia-outras a[target=_blank][rel=noopener]").length >= 18, "todos os atalhos abrem em outra aba (target=_blank + rel=noopener)");

    // 3) trocar de livro e de capítulo continua funcionando
    const livro = d.getElementById("biblia-livro"), capitulo = d.getElementById("biblia-capitulo");
    livro.value = "PSA"; livro.dispatchEvent(new w.Event("change", { bubbles: true }));
    await espera(1200);
    conferir(d.querySelectorAll("#biblia-capitulo option").length === 150, "Salmos tem 150 capítulos");
    capitulo.value = "23"; capitulo.dispatchEvent(new w.Event("change", { bubbles: true }));
    await espera(1200);
    conferir(/O Senhor é o meu pastor/.test(texto()), "Salmo 23 abre com o texto");
    conferir(itens.length === 18 && /PSA\.23\./.test(d.querySelector("#biblia-outras a[href]").getAttribute("href")),
      "os atalhos passam a apontar para Salmos 23 no YouVersion");

    // 4) créditos e licenças junto do texto
    const credito = d.querySelector("#biblia-credito");
    conferir(credito && /Creative Commons/.test(credito.textContent), "o crédito abaixo do texto mostra a licença Creative Commons da tradução guardada");
    conferir(d.querySelector('a[href="assets/biblia/LICENCAS.txt"]'), "a página aponta para o arquivo LICENCAS.txt");

    conferir(erros.length === 0, "nenhum erro de script" + (erros.length ? ": " + erros.join(" | ") : ""));
    w.close();
  } catch (erro) {
    console.error("   ERRO — " + erro.message);
    falhas++;
  } finally {
    servidor.parar();
  }
  console.log(falhas ? "\n❌ BÍBLIA COM PROBLEMAS — " + falhas + " conferência(s) falharam" : "\n✅ BÍBLIA TUDO OK");
  process.exit(falhas ? 1 : 0);
})();

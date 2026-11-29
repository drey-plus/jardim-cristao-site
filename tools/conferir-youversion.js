/* Confere a chave da Plataforma YouVersion e diz quais traduções em português o
   site pode mostrar dentro da própria página (“Pelo YouVersion”, no leitor).

   A chave NÃO fica guardada em lugar nenhum: ela é lida da variável de ambiente
   YVP_APP_KEY (ou do argumento --chave) e só aparece aqui mascarada.

   Uso, na pasta do site (Node 20 ou mais novo):
     YVP_APP_KEY=SUA_CHAVE node tools/conferir-youversion.js
     node tools/conferir-youversion.js --chave SUA_CHAVE
     node tools/conferir-youversion.js --chave SUA_CHAVE --testar   (abre João 1 em cada uma)

   No GitHub, sem instalar nada: Actions → “Conferir a chave do YouVersion”
   (a chave fica no segredo YVP_APP_KEY do repositório).

   O que o programa faz, na ordem:
     1. pede a lista das traduções em português (GET /v1/bibles?language_ranges[]=pt);
     2. marca quais das 18 que o site já conhece estão liberadas para a chave;
     3. com --testar, pede João 1 em cada uma e mostra o que o servidor respondeu
        (200 = pode ler; 403 = falta aceitar a licença no painel; 404 = não existe).
   Nada é gravado no site: é só conferência. */
"use strict";
const fs = require("fs");
const path = require("path");

const BASE = "https://api.youversion.com/v1";
const RAIZ = path.resolve(__dirname, "..");

function argumento(nome) {
  const i = process.argv.indexOf(nome);
  return i !== -1 && process.argv[i + 1] ? String(process.argv[i + 1]).trim() : "";
}

const CHAVE = argumento("--chave") || String(process.env.YVP_APP_KEY || "").trim();
const TESTAR = process.argv.includes("--testar");
const mascarada = CHAVE ? CHAVE.slice(0, 4) + "•".repeat(Math.max(4, CHAVE.length - 8)) + CHAVE.slice(-4) : "";

/* As traduções que o site já conhece (assets/biblia/indice.js). Hoje o site guarda duas e não
   lista mais atalhos para o YouVersion: sem lista, o programa confere todas as que a chave enxerga. */
function traducoesDoSite() {
  try {
    const texto = fs.readFileSync(path.join(RAIZ, "assets", "biblia", "indice.js"), "utf8");
    const indice = JSON.parse(texto.slice(texto.indexOf("{"), texto.lastIndexOf("}") + 1));
    return (indice.youversion || []).map((v) => ({ id: Number(v.id), sigla: v.sigla, nome: v.nome, editora: v.editora || "" }));
  } catch (erro) {
    return [];
  }
}

async function pedir(caminho) {
  let r;
  try {
    r = await fetch(BASE + caminho, { headers: { "X-YVP-App-Key": CHAVE, Accept: "application/json" } });
  } catch (erro) {
    throw new Error("não consegui falar com api.youversion.com (sem internet, ou este ambiente bloqueia o acesso).\n" +
      "   No GitHub dá para conferir sem instalar nada: Actions → “Conferir a chave do YouVersion”.");
  }
  if (r.status === 401) throw new Error("401 — a plataforma não reconheceu a chave. Confira se copiou a App Key inteira.");
  if (r.status === 403) return { status: 403, dados: null };
  if (r.status === 429) throw new Error("429 — muitas consultas em pouco tempo. Espere um minuto e rode de novo.");
  if (!r.ok) return { status: r.status, dados: null };
  return { status: r.status, dados: await r.json() };
}

async function listarPortugues() {
  const juntas = [];
  let pagina = "", voltas = 0;
  do {
    const r = await pedir("/bibles?language_ranges[]=pt&page_size=99" + (pagina ? "&page_token=" + encodeURIComponent(pagina) : ""));
    if (r.status === 403) throw new Error("403 — a chave não tem permissão para listar traduções. Veja as licenças no painel.");
    const dados = r.dados || {};
    (dados.data || []).forEach((b) => {
      if (b && typeof b.id === "number") {
        juntas.push({
          id: b.id,
          sigla: String(b.localized_abbreviation || b.abbreviation || b.id),
          nome: String(b.localized_title || b.title || b.abbreviation || b.id),
          temLivros: !!(b.books && b.books.length),
        });
      }
    });
    pagina = dados.next_page_token || "";
    voltas++;
  } while (pagina && voltas < 5);
  return juntas;
}

(async () => {
  if (!CHAVE) {
    console.log("Nenhuma chave informada.\n");
    console.log("Como conseguir (gratuito, uns 15 minutos):");
    console.log("  1. https://platform.youversion.com  → crie a conta da igreja;");
    console.log("  2. registre o aplicativo (tipo Web/Website) e copie a App Key;");
    console.log("  3. aceite a licença de cada tradução que quiser liberar;");
    console.log("  4. rode de novo:  YVP_APP_KEY=SUA_CHAVE node tools/conferir-youversion.js\n");
    console.log("No GitHub: Settings → Secrets → Actions → novo segredo YVP_APP_KEY, depois");
    console.log("Actions → “Conferir a chave do YouVersion” → Run workflow.");
    process.exit(2);
  }
  console.log("Chave: " + mascarada + "  (não fica guardada em lugar nenhum)\n");

  const site = traducoesDoSite();
  let lista;
  try {
    lista = await listarPortugues();
  } catch (erro) {
    console.log("❌ " + erro.message);
    process.exit(1);
  }

  console.log("Traduções em português que esta chave enxerga: " + lista.length + "\n");
  lista.forEach((b) => console.log("  " + String(b.id).padStart(5) + "  " + (b.sigla + "            ").slice(0, 12) + b.nome));

  if (site.length) {
    const liberadas = site.filter((v) => lista.some((b) => b.id === v.id));
    const fora = site.filter((v) => !lista.some((b) => b.id === v.id));
    console.log("\nDas " + site.length + " que o site já oferece: " + liberadas.length + " aparecem para esta chave.");
    if (fora.length) console.log("  fora: " + fora.map((v) => v.sigla).join(", "));
  }

  const alvo = site.length ? site : lista;

  if (!TESTAR) {
    console.log("\nPara conferir se a licença de cada uma foi aceita (abre João 1 em cada):");
    console.log("  node tools/conferir-youversion.js --chave SUA_CHAVE --testar");
    process.exit(0);
  }

  console.log("\nTestando a leitura de João 1 em cada tradução" + (site.length ? " do site" : " da chave") + "…\n");
  let podem = 0, faltam = 0, outros = 0;
  for (const v of alvo) {
    const existe = lista.some((b) => b.id === v.id);
    if (!existe) { console.log("  ·  " + (v.sigla + "            ").slice(0, 12) + "não está disponível para esta chave"); outros++; continue; }
    const r = await pedir("/bibles/" + v.id + "/passages/JHN.1?format=html&include_headings=true&include_notes=false");
    if (r.status === 200) { console.log("  ✓  " + (v.sigla + "            ").slice(0, 12) + "pode ler dentro do site"); podem++; }
    else if (r.status === 403) { console.log("  !  " + (v.sigla + "            ").slice(0, 12) + "falta ACEITAR a licença desta tradução no painel"); faltam++; }
    else if (r.status === 404) { console.log("  ·  " + (v.sigla + "            ").slice(0, 12) + "esta tradução não tem João 1 (edições só do NT?) ou não existe"); outros++; }
    else { console.log("  ?  " + (v.sigla + "            ").slice(0, 12) + "o servidor respondeu " + r.status); outros++; }
  }

  console.log("\nResumo: " + podem + " liberada(s) · " + faltam + " esperando aceite · " + outros + " indisponível(is)");
  if (podem) console.log("Cole a chave em assets/site-data.js (youversion.chave) e envie as mudanças: no site publicado elas passam a abrir dentro do leitor.");
  if (faltam) console.log("Para as que falta aceitar: platform.youversion.com → seu aplicativo → licenças → aceitar cada uma.");
  process.exit(0);
})().catch((erro) => {
  console.log("❌ " + ((erro && erro.message) || erro));
  process.exit(1);
});

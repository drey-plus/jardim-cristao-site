#!/usr/bin/env python3
"""Verificação do site: tags balanceadas, links internos, âncoras, contagem de palavras, bindings
e citações da Confissão de Fé (iguais ao texto oficial de sobre.html).

Uso (na pasta do site):  python3 tools/validate.py
Funciona em qualquer pasta: o site é procurado ao lado da pasta tools/.
"""
import json, re, shutil, subprocess, sys
from html.parser import HTMLParser
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")      # acentos e símbolos também no terminal do Windows
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[1]        # pasta do site (a que contém a pasta tools)
PAGES = sorted(p for p in ROOT.glob("*.html"))
VOID = {"area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"}

class Checker(HTMLParser):
    def __init__(self, name):
        super().__init__(convert_charrefs=True)
        self.name = name
        self.stack = []
        self.errors = []
        self.ids = set()
        self.text = []
        self.in_script_style = 0
    def handle_starttag(self, tag, attrs):
        if tag in VOID: 
            for k,v in attrs:
                if k=="id": self.ids.add(v)
            return
        if tag in ("script","style"): self.in_script_style += 1
        for k,v in attrs:
            if k=="id" and v: self.ids.add(v)
        self.stack.append((tag, self.getpos()))
    def handle_startendtag(self, tag, attrs):
        for k,v in attrs:
            if k=="id" and v: self.ids.add(v)
    def handle_endtag(self, tag):
        if tag in ("script","style"): self.in_script_style = max(0, self.in_script_style-1)
        if tag in VOID: return
        if not self.stack:
            self.errors.append(f"tag de fechamento sem abertura: </{tag}> na linha {self.getpos()[0]}")
            return
        # fecha até encontrar correspondente
        names = [t for t,_ in self.stack]
        if tag in names:
            while self.stack:
                t, pos = self.stack.pop()
                if t == tag: break
                self.errors.append(f"tag aninhada incorretamente: <{t}> (linha {pos[0]}) foi fechada por </{tag}> na linha {self.getpos()[0]}")
        else:
            self.errors.append(f"</{tag}> inesperado na linha {self.getpos()[0]}")
    def handle_data(self, data):
        if not self.in_script_style:
            self.text.append(data)

results = {}
all_ok = True
for p in PAGES:
    src = p.read_text(encoding="utf-8")
    c = Checker(p.name)
    c.feed(src); c.close()
    for t,pos in c.stack:
        if t != "html":
            c.errors.append(f"tag nunca fechada: <{t}> aberta na linha {pos[0]}")
    words = len(re.sub(r"\s+"," ", " ".join(c.text)).strip().split())
    results[p.name] = {"ids": c.ids, "errors": c.errors, "words": words, "src": src}

# 1) estrutura
for name, r in results.items():
    if r["errors"]:
        all_ok = False
        print(f"[ESTRUTURA] {name}:")
        for e in r["errors"]: print("   -", e)
    else:
        print(f"[ESTRUTURA] {name}: OK ({r['words']} palavras de texto)")

# 2) links internos e âncoras
for name, r in results.items():
    src = r["src"]
    for m in re.finditer(r'(?:href|src)="([^"#]+)(#[^"]*)?"', src):
        target, frag = m.group(1), (m.group(2) or "").lstrip("#")
        if target.startswith(("http", "mailto:", "tel:", "data:")) or not target:
            continue
        tpath = (ROOT / target)
        if not tpath.exists():
            all_ok = False
            print(f"[LINK QUEBRADO] {name} -> {target}")
        if frag and tpath.suffix == ".html" and tpath.exists():
            tinfo = results.get(tpath.name)
            if tinfo is None:
                tinfo = {"ids": set(re.findall(r'id="([^"]+)"', tpath.read_text(encoding="utf-8")))}
            if frag not in tinfo["ids"]:
                all_ok = False
                print(f"[ÂNCORA FALTANDO] {name} -> {target}#{frag}")
    for frag in sorted(set(re.findall(r'href="#([^"]+)"', src))):      # atalhos dentro da própria página
        if frag not in r["ids"]:
            all_ok = False
            print(f"[ÂNCORA FALTANDO] {name} -> #{frag}")

# 3) data-bind: chaves existem em SITE_DATA?  (usa o Node.js para ler o site-data.js)
D = None
if shutil.which("node"):
    lido = subprocess.run(
        ["node", "-e", "global.window={};require(process.argv[1]);console.log(JSON.stringify(window.SITE_DATA))",
         str(ROOT / "assets" / "site-data.js")],
        capture_output=True, text=True, encoding="utf-8")
    try:
        D = json.loads(lido.stdout)
    except ValueError:
        all_ok = False
        print("[DATA-BIND] não consegui ler assets/site-data.js:", (lido.stderr or "").strip()[:300])
else:
    print("[DATA-BIND] Node.js não encontrado — pulei a conferência das chaves do site-data.js")
def resolve(path):
    cur = D
    for part in path.split("."):
        if not isinstance(cur, dict) or part not in cur: return None
        cur = cur[part]
    return cur
for name, r in (results.items() if D is not None else []):
    for m in re.finditer(r'data-bind="(?:text|href|src|wa):([a-zA-Z0-9_.]+)"', r["src"]):
        key = m.group(1)
        v = resolve(key)
        if v is None:
            all_ok = False
            print(f"[DATA-BIND] {name}: chave inexistente em SITE_DATA: {key}")

# 4) ids que app.js espera
for name, r in results.items():
    if 'id="site-header"' not in r["src"]:
        print(f"[CHROME] {name}: sem #site-header"); all_ok=False
    if 'id="site-footer"' not in r["src"]:
        print(f"[CHROME] {name}: sem #site-footer"); all_ok=False

# 5) links externos conhecidos (checar se todos os que o usuário forneceu aparecem)
needed = {
 "https://wa.me/5511940648697":"whatsapp",
 "https://maps.app.goo.gl/oxneXcweUiTopgmt9":"maps",
 "https://www.youtube.com/@PastorDiegoCotrim":"yt-pastor",
 "https://www.youtube.com/@Pastoracarolinacotrim":"yt-pastora",
 "https://www.instagram.com/igrejajardim_cristao/":"insta-igreja",
 "https://www.instagram.com/pastordiegocotrim/":"insta-pastor",
 "https://www.instagram.com/carolinagcotrim/":"insta-pastora",
 "https://www.tiktok.com/@pastordiegocotrim":"tiktok",
}
allsrc = "\n".join(r["src"] for r in results.values()) + (ROOT / "assets" / "site-data.js").read_text(encoding="utf-8")
for u, label in needed.items():
    if u not in allsrc:
        print(f"[DADO FALTANDO] URL não encontrada em lugar algum: {label} ({u})"); all_ok=False

# 6) agenda das páginas × lista de cultos do site-data.js
if D is not None:
    esperados = sorted(f"{c['dia']}-{c['hora']}" for c in D.get("cultos", []))
    achou_agenda = False
    for name, r in results.items():
        na_pagina = sorted(re.findall(r'data-culto="([^"]+)"', r["src"]))
        if not na_pagina:
            continue
        achou_agenda = True
        if na_pagina != esperados:
            all_ok = False
            print(f"[AGENDA] {name}: os cultos da página ({', '.join(na_pagina)}) são diferentes da lista “cultos” de assets/site-data.js ({', '.join(esperados)})")
    if not achou_agenda:
        all_ok = False
        print("[AGENDA] nenhuma página mostra a agenda de cultos (data-culto)")

# 6b) Versículo do Dia (um para cada dia do ano) e Bíblia guardada no site
versiculos_js = ROOT / "assets" / "versiculos-data.js"
if not versiculos_js.exists():
    all_ok = False
    print("[VERSÍCULOS] falta assets/versiculos-data.js — rode: python3 tools/biblia/montar-versiculos.py")
else:
    _txt = versiculos_js.read_text(encoding="utf-8")
    try:
        _dias = json.loads(_txt[_txt.index("{", _txt.index("=")):_txt.rindex("}") + 1]).get("dias", {})
    except ValueError:
        _dias = {}
    _ruins = [d for d, v in _dias.items() if not (isinstance(v, list) and len(v) == 3 and all(isinstance(x, str) and x.strip() for x in v))]
    if len(_dias) != 366 or _ruins:
        all_ok = False
        print(f"[VERSÍCULOS] assets/versiculos-data.js deve ter 366 dias, cada um com trecho, referência e texto (tem {len(_dias)}; com problema: {_ruins[:5]})")
    else:
        print(f"[VERSÍCULOS] {len(_dias)} dias em assets/versiculos-data.js")
    for name, r in results.items():
        if "data-versiculo-texto" in r["src"] and "assets/versiculos-data.js" not in r["src"]:
            all_ok = False
            print(f"[VERSÍCULOS] {name} mostra o versículo do dia mas não carrega assets/versiculos-data.js")
indice_biblia = ROOT / "assets" / "biblia" / "indice.js"
if (ROOT / "biblia.html").exists():
    if not indice_biblia.exists():
        all_ok = False
        print("[BÍBLIA] falta assets/biblia/indice.js — rode: python3 tools/biblia/montar-biblia.py")
    else:
        _txt = indice_biblia.read_text(encoding="utf-8")
        _ind = json.loads(_txt[_txt.index("{", _txt.index("=")):_txt.rindex("}") + 1])
        _faltam = [f"{t['id']}/{l[0]}.js" for t in _ind["traducoes"] for l in _ind["livros"]
                   if (t.get("so") != "nt" or l[4] == "nt") and not (ROOT / "assets" / "biblia" / t["id"] / f"{l[0]}.js").is_file()]
        if len(_ind["livros"]) != 66 or _faltam or not _ind["traducoes"]:
            all_ok = False
            print(f"[BÍBLIA] a Bíblia do site está incompleta ({len(_ind['livros'])} livros na lista; arquivos que faltam: {_faltam[:5]})")
        else:
            print(f"[BÍBLIA] {len(_ind['traducoes'])} traduções guardadas no site ({', '.join(t['sigla'] for t in _ind['traducoes'])}) e 66 livros")

# 7) arquivos citados no CSS, nos dados dos vídeos e na lista do modo offline (sw.js)
def conferir_arquivos(origem, caminhos, base=ROOT):
    global all_ok
    for c in caminhos:
        if not (base / c).is_file():
            all_ok = False
            print(f"[ARQUIVO FALTANDO] {origem} cita {c}, que não existe")

css = (ROOT / "assets" / "styles.css").read_text(encoding="utf-8")
conferir_arquivos("assets/styles.css", {u for u in re.findall(r'url\(\s*["\']?([^"\')]+)', css) if not u.startswith(("data:", "http", "#"))}, ROOT / "assets")
videos = ROOT / "assets" / "videos-data.js"
if videos.exists():
    conferir_arquivos("assets/videos-data.js", set(re.findall(r'"(assets/videos/[^"]+)"', videos.read_text(encoding="utf-8"))))
    # Página que mostra vídeos precisa da cópia guardada dos vídeos — a de Mensagens
    # (assets/videos-data.js) ou, na página Testemunhos, a lista própria
    # (assets/testemunhos-data.js), que é alimentada por /api/testemunhos.
    usa = [name for name, r in results.items()
           if "data-videos=" in r["src"]
           and "assets/videos-data.js" not in r["src"]
           and "assets/testemunhos-data.js" not in r["src"]]
    for name in usa:
        all_ok = False
        print(f"[VÍDEOS] {name} mostra vídeos mas não carrega assets/videos-data.js")
else:
    all_ok = False
    print("[VÍDEOS] falta assets/videos-data.js — rode: python3 tools/atualizar-videos.py")
sw = ROOT / "sw.js"
if sw.exists():
    lista = re.search(r"addAll\(\[(.*?)\]\)", sw.read_text(encoding="utf-8"), re.S)
    if lista:
        conferir_arquivos("sw.js", set(re.findall(r'"([^"]+)"', lista.group(1))))

# 8) nada de fora deve ser carregado ao abrir as páginas (letras e imagens ficam no próprio site)
#    Exceção: o próprio domínio do site, em <link rel="canonical"> — é um endereço declarado, não um download.
DOMINIO = "https://jardimcristao.com.br"
for name, r in results.items():
    for m in re.finditer(r'<(link|script|img|iframe)\b[^>]*?(?:href|src)="(https?://[^"]+)"', r["src"]):
        if m.group(1) == "link" and m.group(2).startswith(DOMINIO + "/") and 'rel="canonical"' in m.group(0):
            continue
        all_ok = False
        print(f"[RECURSO EXTERNO] {name} carrega {m.group(2)[:80]} ao abrir")

# 9) Confissão de Fé — o texto oficial fica em sobre.html (data-oficial="chave").
#    As outras páginas citam esse texto: data-cita="chave" (o texto inteiro) ou
#    data-cita-trecho="chave" (um pedaço). Aqui se confere se tudo continua igual ao oficial.
class Marcados(HTMLParser):
    """Recolhe o texto dos elementos marcados com data-oficial, data-cita ou data-cita-trecho."""
    ATRIBUTOS = ("data-oficial", "data-cita", "data-cita-trecho")
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.achados = []      # (atributo, chave, texto, linha)
        self.abertos = []      # [atributo, chave, nível, pedaços de texto, linha]
    def handle_starttag(self, tag, attrs):
        if tag in VOID: return
        for a in self.abertos: a[2] += 1
        d = dict(attrs)
        for nome in self.ATRIBUTOS:
            if d.get(nome):
                self.abertos.append([nome, d[nome], 1, [], self.getpos()[0]])
    def handle_endtag(self, tag):
        if tag in VOID: return
        for a in self.abertos: a[2] -= 1
        for a in [a for a in self.abertos if a[2] <= 0]:
            self.achados.append((a[0], a[1], " ".join("".join(a[3]).split()), a[4]))
            self.abertos.remove(a)
    def handle_data(self, data):
        for a in self.abertos: a[3].append(data)

oficial, citacoes = {}, []
for name, r in results.items():
    m = Marcados(); m.feed(r["src"]); m.close()
    for atributo, chave, texto, linha in m.achados:
        if atributo != "data-oficial":
            citacoes.append((name, linha, atributo, chave, texto))
        elif name != "sobre.html":
            all_ok = False
            print(f"[CONFISSÃO] {name} (linha {linha}): o texto oficial (data-oficial) deve ficar só em sobre.html — nas outras páginas use data-cita")
        elif chave in oficial:
            all_ok = False
            print(f"[CONFISSÃO] sobre.html (linha {linha}): o trecho oficial “{chave}” aparece duas vezes")
        else:
            oficial[chave] = texto

if "sobre.html" in results:
    def em_ordem(prefixo):
        """Quantos trechos numerados (prefixo-1, prefixo-2…) existem, se estiverem em ordem e sem falhas."""
        nums = sorted(int(k[len(prefixo):]) for k in oficial if re.fullmatch(re.escape(prefixo) + r"\d+", k))
        return len(nums) if nums and nums == list(range(1, len(nums) + 1)) else 0
    n_art, n_val = em_ordem("art-"), em_ordem("valor-")
    if n_art and em_ordem("titulo-") != n_art:      # cada artigo tem o seu título (titulo-1, titulo-2…)
        n_art = 0
    faltam = [k for k in ("visao-teologica", "missao", "visao") if not oficial.get(k)]
    vazios = [k for k, v in oficial.items() if not v]
    sem_ancora = [f"art-{i}" for i in range(1, n_art + 1) if f"art-{i}" not in results["sobre.html"]["ids"]]
    if faltam or vazios or not n_art or not n_val or sem_ancora:
        all_ok = False
        print("[CONFISSÃO] sobre.html: o texto oficial está incompleto —",
              "; ".join(x for x in (
                  faltam and "falta: " + ", ".join(faltam),
                  vazios and "sem texto: " + ", ".join(vazios),
                  not n_art and "os artigos (art-1, art-2…) e os títulos deles (titulo-1, titulo-2…) não estão numerados em ordem",
                  not n_val and "os valores (valor-1, valor-2…) não estão numerados em ordem",
                  sem_ancora and "artigo sem id para receber links: " + ", ".join(sem_ancora)) if x))
    else:
        print(f"[CONFISSÃO] sobre.html: visão teológica, missão, visão, {n_val} valores e {n_art} artigos")
    # o documento original da igreja fica guardado em tools/confissao-de-fe-original.txt
    caminho_original = Path(__file__).resolve().parent / "confissao-de-fe-original.txt"
    if caminho_original.exists():
        import unicodedata
        igual = lambda t: " ".join(unicodedata.normalize("NFC", t).split())     # só espaços e quebras de linha são ignorados
        resto = igual(caminho_original.read_text(encoding="utf-8-sig"))
        fora = []
        for chave, texto in sorted(oficial.items(), key=lambda kv: -len(kv[1])):   # dos trechos maiores para os menores
            texto = igual(texto)
            if texto and texto in resto: resto = resto.replace(texto, " ", 1)
            else: fora.append(chave)
        for cabecalho in ("nossa visão teológica", "nossa confissão de fé", "nossa missão", "nossa visão", "nossos valores"):
            resto = re.sub(re.escape(cabecalho), " ", resto, flags=re.I)
        sobra = re.findall(r"[A-Za-zÀ-ÿ]+", resto)       # do original só podem sobrar números, pontuação e marcadores
        if fora:
            all_ok = False
            print("[CONFISSÃO] sobre.html: trecho diferente do documento original (tools/confissao-de-fe-original.txt): " + ", ".join(sorted(fora)))
        elif sobra:
            all_ok = False
            print("[CONFISSÃO] há texto no documento original que não está em sobre.html: “" + " ".join(sobra[:14]) + ("…" if len(sobra) > 14 else "") + "”")
        else:
            print("[CONFISSÃO] sobre.html confere, palavra por palavra, com o documento original da igreja (tools/confissao-de-fe-original.txt)")
    diferentes = 0
    for name, linha, atributo, chave, texto in citacoes:
        base = oficial.get(chave)
        if base is None:
            problema = f"cita “{chave}”, que não existe no texto oficial de sobre.html"
        elif atributo == "data-cita" and texto != base:
            problema = f"a citação “{chave}” está diferente do texto oficial de sobre.html"
        elif atributo == "data-cita-trecho" and (not texto or texto not in base):
            problema = f"o trecho citado de “{chave}” não aparece assim no texto oficial de sobre.html"
        else:
            continue
        diferentes += 1
        all_ok = False
        print(f"[CONFISSÃO] {name} (linha {linha}): {problema}")
    if citacoes and not diferentes:
        paginas = sorted({c[0] for c in citacoes})
        print(f"[CONFISSÃO] {len(citacoes)} citações em {len(paginas)} páginas conferem com o texto oficial ({', '.join(paginas)})")

# 10) Palavras que o site não usa e frases de promessa.
#     a) A igreja recebe DÍZIMOS E OFERTAS (adoração a Deus), e não “doações”: o site não usa as palavras
#        “doação”, “doações”, “donativos” nem o verbo “doar”.
#     b) O Google Ads / Google Ad Grants não aceita promessa de cura ou de resultado, nem nos anúncios
#        nem nas páginas do site (veja o CHECKLIST-GOOGLE-AD-GRANTS.md).
#     ✏️ Para liberar ou vigiar outra palavra ou frase, edite as três listas abaixo.
PALAVRAS_QUE_O_SITE_NAO_USA = (
    r"\bdo(?:a|am|amos|ando|ar|arem|armos|aram|ou|e|em|ei|ad[oa]s?|ador(?:es|as?)?|a[cç][aã]o|a[cç][oõ]es)\b"
    r"|\bdonativos?\b"
)
FRASES_PERMITIDAS = [
    "A natureza de Deus é inclinada a doar!",      # frase da própria igreja para o Jardim Solidário
]
_BENS = r"(?:cura|milagre|bênção|bençãos|bênçãos|vitória|prosperidade|libertação|resultado)s?"
FRASES_DE_PROMESSA = [
    r"\b(?:receba|recebam|alcance|conquiste|garanta|busque|venha (?:receber|buscar)|tome posse d[aeo])\s+(?:já\s+|hoje\s+|agora\s+)?(?:[ao]\s+)?(?:sua\s+|seu\s+)?" + _BENS,
    _BENS + r"\s+(?:é\s+|são\s+|está\s+)?(?:garantid[oa]s?|cert[oa]s?|imediat[oa]s?)\b",
    r"\bgarant\w+\s+(?:[ao]\s+|de\s+)?(?:sua\s+|seu\s+)?" + _BENS,
    r"\b(?:seja|será|serás|sejam|serão|fique|ficará|saia|sairá)\s+curad[oa]s?\b",
    r"\bcura(?:mos|r)?\s+(?:d[oae]s?|para|contra)\s+(?:[ao]\s+)?(?:câncer|cancer|diabetes|depressão|ansiedade|aids|hiv|artrite|alzheimer|covid|vícios?|doenças?)",
    r"\bem dobro\b", r"\bcem vezes mais\b", r"\bcem por um\b", r"\bfique rico\b", r"\benriqueç\w+",
    r"\bprosperidade financeira\b", r"\bretorno (?:financeiro )?garantido\b", r"\bmilagre\s+(?:hoje|agora|garantido)\b",
]
_NEGACAO = re.compile(r"\b(?:não|nem|sem|nunca|jamais)\b[^.!?;:]*$", re.I)      # “não é promessa nem garantia de cura” não conta

def _linha(texto, pos):
    return texto.count("\n", 0, pos) + 1

def _sem_trechos(texto, padrao):
    """Troca por espaços o que casa com o padrão (as posições e as linhas continuam as mesmas)."""
    return re.sub(padrao, lambda m: re.sub(r"[^\n]", " ", m.group(0)), texto, flags=re.S)

arquivos_de_texto = [(name, r["src"]) for name, r in results.items()]
# (o texto bíblico de assets/biblia/<tradução>/ não entra nesta conferência: são as palavras da tradução, não as do site;
#  já os versículos escolhidos para a página inicial — assets/versiculos-data.js — entram)
for rel in ("assets/site-data.js", "assets/app.js", "assets/biblia.js", "assets/biblia/indice.js", "assets/versiculos-data.js", "assets/styles.css", "manifest.webmanifest"):
    if (ROOT / rel).exists():
        arquivos_de_texto.append((rel, (ROOT / rel).read_text(encoding="utf-8")))

achados_palavras, achados_promessas, permitidas = [], [], 0
for nome, texto in arquivos_de_texto:
    texto = _sem_trechos(texto, r"data:[a-z]+/[^\"')\s]+")            # imagens embutidas não são texto
    for frase in FRASES_PERMITIDAS:
        permitidas += texto.count(frase)
        texto = texto.replace(frase, " " * len(frase))
    for m in re.finditer(PALAVRAS_QUE_O_SITE_NAO_USA, texto, flags=re.I):
        achados_palavras.append((nome, _linha(texto, m.start()), m.group(0)))
    visivel = _sem_trechos(texto, r"<!--.*?-->") if nome.endswith(".html") else texto      # recados a quem edita não contam
    for padrao in FRASES_DE_PROMESSA:
        for m in re.finditer(padrao, visivel, flags=re.I):
            if not _NEGACAO.search(visivel[max(0, m.start() - 90):m.start()]):
                achados_promessas.append((nome, _linha(visivel, m.start()), " ".join(m.group(0).split())))
for p in sorted(ROOT.rglob("*")):                                       # nomes de arquivos e pastas do site
    rel = p.relative_to(ROOT)
    if rel.parts[0] in ("uploads", "exportar", "apresentacao", "site-em-arquivo-unico", "node_modules") or rel.parts[0].startswith("."):
        continue
    if re.search(r"doa[cç]|donativ", p.name, flags=re.I):
        achados_palavras.append((str(rel), 0, p.name))
for nome, linha, palavra in achados_palavras:
    all_ok = False
    onde = f"{nome} (linha {linha})" if linha else f"nome de arquivo {nome}"
    print(f"[PALAVRAS] {onde}: “{palavra}” — a igreja usa “dízimos e ofertas” (veja “Palavras que o site não usa” no COMO-EDITAR.md)")
for nome, linha, frase in achados_promessas:
    all_ok = False
    print(f"[PALAVRAS] {nome} (linha {linha}): “{frase}” parece promessa de cura ou de resultado, que o Google Ads não aceita (veja o CHECKLIST-GOOGLE-AD-GRANTS.md)")
if not achados_palavras and not achados_promessas:
    print(f"[PALAVRAS] {len(arquivos_de_texto)} arquivos conferidos: o site fala em “dízimos e ofertas” (nenhuma “doação”, “doações”, “donativos” ou “doar”"
          + (f", fora a frase do Jardim Solidário, que aparece {permitidas} vez(es)" if permitidas else "") + ") e não tem frases de promessa de cura ou de resultado")
# os títulos dos vídeos vêm do YouTube: só um aviso, para quem publica decidir
videos_js = ROOT / "assets" / "videos-data.js"
if videos_js.exists():
    for m in re.finditer(r'"titulo"\s*:\s*"((?:[^"\\]|\\.)*)"', videos_js.read_text(encoding="utf-8")):
        titulo = m.group(1)
        if re.search(PALAVRAS_QUE_O_SITE_NAO_USA, titulo, flags=re.I) or any(re.search(p, titulo, flags=re.I) for p in FRASES_DE_PROMESSA):
            print(f"[PALAVRAS] aviso (não é erro): o título de vídeo “{titulo}”, que vem do YouTube, usa uma palavra ou frase que o site evita")

print("\n" + ("TUDO OK ✅" if all_ok else "HÁ PROBLEMAS ❌"))
sys.exit(0 if all_ok else 1)

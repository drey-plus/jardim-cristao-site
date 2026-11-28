#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Monta a BÍBLIA que fica guardada no site:  assets/biblia/

O texto vem do eBible.org, que distribui traduções de uso livre (cada uma com a sua licença).
Este programa baixa os arquivos de cada tradução e grava, para cada livro, um arquivo pequeno
que a página  biblia.html  carrega só quando a pessoa abre aquele livro.

Como usar (na pasta do site, com internet):
    python3 tools/biblia/montar-biblia.py

Não precisa instalar nada. Os arquivos baixados ficam guardados em  tools/biblia/.baixados/
(pasta oculta, que não vai para o zip nem para o ar) para não baixar tudo de novo.

O que ele grava
    assets/biblia/<tradução>/<LIVRO>.js   o texto de cada livro (GEN.js, EXO.js … REV.js)
    assets/biblia/indice.js               a lista dos livros, das traduções e os créditos
    assets/biblia/LICENCAS.txt            os créditos e as licenças de cada tradução

✏️ O QUE DÁ PARA AJUSTAR AQUI
    TRADUCOES ... quais traduções entram (só as que o eBible.org marca como de uso livre)
    YOUVERSION .. a lista de traduções oferecidas como atalho para o YouVersion

Depois de rodar, refaça também o Versículo do Dia:  python3 tools/biblia/montar-versiculos.py
"""
import io
import json
import re
import sys
import urllib.request
import zipfile
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "assets" / "biblia"
BAIXADOS = Path(__file__).resolve().parent / ".baixados"
FONTE = "https://ebible.org/Scriptures/"

# Os 66 livros, na ordem da Bíblia, com o código que o YouVersion e os tradutores usam (USFM)
LIVROS = ("GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA "
          "JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE "
          "1JN 2JN 3JN JUD REV").split()
PRIMEIRO_DO_NOVO = LIVROS.index("MAT")
# nome e abreviatura de cada livro, na mesma ordem (a abreviatura também serve para a busca “Ir para…”, por isso não se repete)
NOMES = ("Gênesis=Gn Êxodo=Êx Levítico=Lv Números=Nm Deuteronômio=Dt Josué=Js Juízes=Jz Rute=Rt 1_Samuel=1Sm 2_Samuel=2Sm 1_Reis=1Rs 2_Reis=2Rs "
         "1_Crônicas=1Cr 2_Crônicas=2Cr Esdras=Ed Neemias=Ne Ester=Et Jó=Jó Salmos=Sl Provérbios=Pv Eclesiastes=Ec Cânticos=Ct Isaías=Is "
         "Jeremias=Jr Lamentações=Lm Ezequiel=Ez Daniel=Dn Oseias=Os Joel=Jl Amós=Am Obadias=Ob Jonas=Jn Miqueias=Mq Naum=Na Habacuque=Hc "
         "Sofonias=Sf Ageu=Ag Zacarias=Zc Malaquias=Ml Mateus=Mt Marcos=Mc Lucas=Lc João=Jo Atos=At Romanos=Rm 1_Coríntios=1Co 2_Coríntios=2Co "
         "Gálatas=Gl Efésios=Ef Filipenses=Fp Colossenses=Cl 1_Tessalonicenses=1Ts 2_Tessalonicenses=2Ts 1_Timóteo=1Tm 2_Timóteo=2Tm Tito=Tt "
         "Filemom=Fm Hebreus=Hb Tiago=Tg 1_Pedro=1Pe 2_Pedro=2Pe 1_João=1Jo 2_João=2Jo 3_João=3Jo Judas=Jd Apocalipse=Ap").split()
assert len(NOMES) == len(LIVROS) == 66 and len({n.split("=")[1].lower() for n in NOMES}) == 66

# id = nome da pasta em assets/biblia/ · ebible = código da tradução no eBible.org
# "avisos" = o que cada licença manda mostrar junto do texto
TRADUCOES = [
    {
        "id": "nbv", "ebible": "poronbv", "sigla": "NBV", "nome": "Nova Bíblia Viva",
        "resumo": "Bíblia completa, em linguagem simples, de hoje.",
        "credito": "Biblica® Open Nova Bíblia Viva™ Copyright © 2007, 2010 by Biblica, Inc. “Biblica” é uma marca registrada na Oficina de "
                   "Patentes e Marcas dos Estados Unidos por Biblica, Inc. Usado com permissão. "
                   "A obra original está disponível gratuitamente em www.biblica.com e open.bible.",
        "licenca": "Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional", "licencaUrl": "https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br",
        "site": "https://open.bible/",
    },
    {
        "id": "blt", "ebible": "porblt", "sigla": "BLT", "nome": "Bíblia Livre Para Todos",
        "resumo": "Só o Novo Testamento, em linguagem atual.",
        "credito": "Bíblia Livre Para Todos, Copyright © 2022 Free Bible Ministry, Inc.",
        "licenca": "Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional", "licencaUrl": "https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br",
        "site": "https://ebible.org/porblt/",
    },
]
# o que mudou em relação ao arquivo original (as licenças pedem que isso fique à vista)
ADAPTACAO = ("No site, o texto aparece sem as notas de rodapé e com um versículo por linha, e o título de cada salmo fica acima do "
             "versículo 1. As palavras do texto não foram alteradas.")

# Traduções que o YouVersion (bible.com) oferece em português: a página abre o mesmo capítulo lá, em outra aba.
# (número da tradução no YouVersion, sigla usada no endereço, nome)
YOUVERSION = [
    # As traduções em português do Brasil que a igreja pode abrir no YouVersion (bible.com).
    # (número no YouVersion, sigla, nome, editora dona dos direitos — "" quando não se sabe ao certo)
    (2645, "A21", "Bíblia Almeida Século 21", "Edições Vida Nova"),
    (1608, "ARA", "Almeida Revista e Atualizada", "Sociedade Bíblica do Brasil (SBB)"),
    (212, "ARC", "Almeida Revista e Corrigida", "Sociedade Bíblica do Brasil (SBB)"),
    (3407, "ARC", "Almeida Revista e Corrigida (Portugal e Brasil)", "Sociedade Bíblica do Brasil (SBB)"),
    (4542, "AVM", "Bíblia Sagrada Ave-Maria", "Editora Ave-Maria"),
    (3254, "BLT", "Bíblia Livre Para Todos", "Free Bible Ministry"),
    (4896, "FHB-PT", "Bíblia Portuguesa · Bíblia do Coração do Pai", ""),
    (4094, "MZNVI", "Nova Versão Internacional, Português de Moçambique", "Biblica"),
    (1840, "NAA", "Nova Almeida Atualizada", "Sociedade Bíblica do Brasil (SBB)"),
    (1966, "NBV-P", "Nova Bíblia Viva Português", "Mundo Cristão"),
    (211, "NTLH", "Nova Tradução na Linguagem de Hoje", "Sociedade Bíblica do Brasil (SBB)"),
    (4539, "NTLH CE", "Nova Tradução na Linguagem de Hoje — Edição Católica", "Sociedade Bíblica do Brasil (SBB)"),
    (4509, "NTVDP", "O Novo Testamento: Vida do Pai", ""),
    (129, "NVI", "Nova Versão Internacional — Português", "Biblica"),
    (4360, "NVI", "Nova Versão Internacional 2011", "Biblica"),
    (1930, "NVT", "Nova Versão Transformadora", "Mundo Cristão"),
    (277, "TB", "Tradução Brasileira", "Sociedade Bíblica do Brasil (SBB)"),
    (200, "VFL", "Versão Fácil de Ler", "Bible League International"),
]

NOTA_YOUVERSION = (
    "Estas traduções pertencem às editoras que aparecem ao lado de cada nome. O texto delas não fica guardado "
    "no site: o leitor abre o capítulo no YouVersion (bible.com), que tem a autorização de cada editora. Quando a "
    "igreja tem a chave da Plataforma YouVersion e aceitou a licença daquela tradução, o capítulo é pedido à API "
    "oficial e aparece dentro do site."
)


def baixar(nome):
    """Devolve o zip pedido (do eBible.org), guardando uma cópia para a próxima vez."""
    BAIXADOS.mkdir(exist_ok=True)
    destino = BAIXADOS / nome
    if not destino.exists():
        print(f"   baixando {nome} …")
        pedido = urllib.request.Request(FONTE + nome, headers={"User-Agent": "Mozilla/5.0 (montar-biblia; site da Igreja Jardim Cristão)"})
        destino.write_bytes(urllib.request.urlopen(pedido, timeout=180).read())
    return zipfile.ZipFile(io.BytesIO(destino.read_bytes()))


def limpar(texto):
    """Tira de um trecho de USFM as notas e as marcas, deixando só as palavras."""
    texto = re.sub(r"\\f\s.*?\\f\*", "", texto, flags=re.S)             # notas de rodapé
    texto = re.sub(r"\\x\s.*?\\x\*", "", texto, flags=re.S)             # referências cruzadas
    texto = re.sub(r"\\\+?[a-z]+\d?\*?", "", texto)                     # demais marcas (\nd, \add, \it…)
    return re.sub(r"\s+", " ", texto).strip()


def ler_usfm(pacote):
    """Do USFM saem só duas coisas: o título dos salmos e onde começam os parágrafos."""
    nomes, titulos, paragrafos = {}, {}, {}
    for arquivo in sorted(pacote.namelist()):
        m = re.match(r"\d+-([0-9A-Z]{3})\w*\.usfm$", arquivo)
        if not m or m.group(1) not in LIVROS:
            continue
        livro, cap, novo_paragrafo = m.group(1), 0, False
        info = nomes.setdefault(livro, {})
        for linha in pacote.read(arquivo).decode("utf-8-sig").splitlines():
            linha = linha.strip()
            marca = re.match(r"\\(\w+)\*?\s*(.*)$", linha)
            if not marca:
                continue
            tipo, resto = marca.group(1), marca.group(2)
            if tipo in ("h", "toc1", "toc2", "toc3"):
                info[tipo] = resto.strip()
            elif tipo == "c":
                cap, novo_paragrafo = int(resto.split()[0]), False
            elif tipo == "d" and cap:
                titulos.setdefault(livro, {})[cap] = limpar(resto)
            if cap and re.fullmatch(r"p|m|pi\d?|q\d?|li\d?|mi|nb|pc|qa|lh|lf", tipo):
                novo_paragrafo = True
                linha = resto
            for v in re.finditer(r"\\v (\d+)", linha):
                if novo_paragrafo:
                    paragrafos.setdefault(livro, {}).setdefault(cap, []).append(int(v.group(1)))
                    novo_paragrafo = False
    return nomes, titulos, paragrafos


def ler_versiculos(pacote, codigo):
    """O texto (um versículo por linha). Devolve {livro: {capítulo: {versículo: texto}}}, na ordem da Bíblia."""
    linhas = pacote.read(f"{codigo}_vpl.txt").decode("utf-8-sig").splitlines()
    ordem, biblia = [], {}
    for linha in linhas:
        if not linha.strip():
            continue
        m = re.match(r"^(\S+) (\d+):(\d+) ?(.*)$", linha)
        if not m:
            sys.exit(f"❌ {codigo}: linha fora do padrão: {linha[:80]!r}")
        if m.group(1) not in biblia:
            ordem.append(m.group(1)); biblia[m.group(1)] = {}
        biblia[m.group(1)].setdefault(int(m.group(2)), {})[int(m.group(3))] = re.sub(r"\s+", " ", m.group(4)).strip()
    return ordem, biblia


def montar(trad):
    print(f"▶ {trad['nome']} ({trad['ebible']})")
    ordem, biblia = ler_versiculos(baixar(trad["ebible"] + "_vpl.zip"), trad["ebible"])
    nomes, titulos, paragrafos = ler_usfm(baixar(trad["ebible"] + "_usfm.zip"))
    # os arquivos de texto usam códigos próprios (JOH, MAR…): a ordem dos livros diz qual é qual
    if len(ordem) == 66:
        codigos = LIVROS
    elif len(ordem) == 27:
        codigos = LIVROS[PRIMEIRO_DO_NOVO:]
    else:
        sys.exit(f"❌ {trad['nome']}: esperava 66 livros (ou 27, se for só o Novo Testamento) e achei {len(ordem)}")
    pasta = SAIDA / trad["id"]
    pasta.mkdir(parents=True, exist_ok=True)
    for velho in pasta.glob("*.js"):
        velho.unlink()
    capitulos = versiculos = bytes_total = sem_titulo = 0
    por_livro = {}
    for bruto, livro in zip(ordem, codigos):
        caps = biblia[bruto]
        if sorted(caps) != list(range(1, len(caps) + 1)):
            sys.exit(f"❌ {trad['nome']}: capítulos fora de ordem em {livro}")
        lista, extras_d, extras_p = [], {}, {}
        for c in range(1, len(caps) + 1):
            versos = caps[c]
            texto = [versos.get(v, "") for v in range(1, max(versos) + 1)]
            titulo = titulos.get(livro, {}).get(c)
            if titulo:                                   # no arquivo de texto, o título do salmo vem grudado no versículo 1
                if texto[0].startswith(titulo):
                    texto[0] = texto[0][len(titulo):].strip()
                    extras_d[str(c)] = titulo.rstrip(":").strip()
                else:
                    sem_titulo += 1
            pars = [v for v in paragrafos.get(livro, {}).get(c, []) if v > 1]
            if len(pars) >= 2:                           # só interessa quando a tradução usa parágrafos de verdade
                extras_p[str(c)] = pars
            lista.append(texto)
            capitulos += 1; versiculos += sum(1 for t in texto if t)
        extras = {}
        if extras_d: extras["d"] = extras_d
        if extras_p: extras["p"] = extras_p
        codigo_js = (f"/* {trad['credito']} Licença: {trad['licenca']} ({trad['licencaUrl']}). {ADAPTACAO} */\n"
                     f"JC_BIBLIA.livro({json.dumps(trad['id'])},{json.dumps(livro)},{json.dumps(lista, ensure_ascii=False, separators=(',', ':'))},"
                     f"{json.dumps(extras, ensure_ascii=False, separators=(',', ':'))});\n")
        (pasta / f"{livro}.js").write_text(codigo_js, encoding="utf-8")
        bytes_total += len(codigo_js.encode("utf-8"))
        por_livro[livro] = [len(cap) for cap in lista]
    print(f"   {len(codigos)} livros · {capitulos} capítulos · {versiculos} versículos · {bytes_total / 1e6:.1f} MB"
          + (f" · ⚠ {sem_titulo} título(s) de salmo não separados" if sem_titulo else ""))
    return codigos, por_livro


def principal():
    SAIDA.mkdir(parents=True, exist_ok=True)
    for pasta in SAIDA.iterdir():                        # tradução que saiu da lista: a pasta dela sai também
        if pasta.is_dir() and pasta.name not in {t["id"] for t in TRADUCOES}:
            for arquivo in pasta.glob("*.js"):
                arquivo.unlink()
            pasta.rmdir()
    traducoes, contagem = [], None
    for trad in TRADUCOES:
        codigos, por_livro = montar(trad)
        if len(codigos) == 66 and not contagem:
            contagem = por_livro
        traducoes.append({"id": trad["id"], "sigla": trad["sigla"], "nome": trad["nome"], "resumo": trad["resumo"],
                          "so": "" if len(codigos) == 66 else "nt", "credito": trad["credito"], "licenca": trad["licenca"],
                          "licencaUrl": trad["licencaUrl"], "site": trad["site"]})
    if not contagem:
        sys.exit("❌ É preciso ter ao menos uma tradução com a Bíblia inteira (ela dá o tamanho dos livros).")
    livros = []
    for i, cod in enumerate(LIVROS):
        nome, abreviatura = NOMES[i].replace("_", " ").split("=")
        livros.append([cod, nome, abreviatura, len(contagem[cod]), "at" if i < PRIMEIRO_DO_NOVO else "nt"])
    indice = {"livros": livros, "traducoes": traducoes, "adaptacao": ADAPTACAO,
              "youversion": [{"id": n, "sigla": s, "nome": nome, "editora": ed} for n, s, nome, ed in YOUVERSION],
              "youversionNota": NOTA_YOUVERSION}
    (SAIDA / "indice.js").write_text(
        "/* =========================================================\n"
        "   BÍBLIA DO SITE — lista dos livros, das traduções guardadas no site e dos atalhos para o YouVersion.\n"
        "   Arquivo gravado por tools/biblia/montar-biblia.py (as listas são ajustadas lá).\n"
        "   ========================================================= */\n"
        "window.SITE_BIBLIA = " + json.dumps(indice, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    linhas = ["BÍBLIA DO SITE — CRÉDITOS E LICENÇAS", "=" * 37, "",
              "O texto bíblico desta pasta vem do eBible.org (https://ebible.org), que distribui", "traduções de uso livre. Cada tradução tem a sua licença:", ""]
    for t in TRADUCOES:
        linhas += [f"{t['nome']} ({t['sigla']})", f"  {t['credito']}", f"  Licença: {t['licenca']} — {t['licencaUrl']}",
                   f"  Origem: https://ebible.org/{t['ebible']}/ · {t['site']}", ""]
    linhas += ["O que foi adaptado para o site", f"  {ADAPTACAO}", "",
               "=" * 37, "AS OUTRAS TRADUÇÕES EM PORTUGUÊS — LIDAS NO YOUVERSION, NÃO GUARDADAS AQUI", "=" * 37, "",
               "Estas traduções têm dono: os direitos são das editoras e dos autores. O site NÃO guarda o texto",
               "delas — nem no servidor, nem no cache do aplicativo. Em vez disso, cada capítulo é aberto no",
               "YouVersion (bible.com), que tem a autorização das editoras; ou, quando a igreja tem a chave da",
               "Plataforma YouVersion e aceitou a licença da tradução, é pedido à API oficial e aparece dentro do",
               "site. O © de cada uma está na página dela no YouVersion (o endereço vai abaixo).", ""]
    for n, s2, nome, editora in YOUVERSION:
        linhas.append(f"{nome} ({s2}) — {editora or 'editora detentora dos direitos (veja no YouVersion)'}")
        linhas.append(f"  https://www.bible.com/pt/bible/{n}")
        if s2 == "BLT":
            linhas.append("  Atenção: a BLT também está guardada no site, com a licença livre dela (Creative Commons).")
        linhas.append("")
    linhas += ["Por que as outras Bíblias em português que existem por aí na internet não entram aqui",
               "  Coleções de Bíblias em JSON (por exemplo, repositórios com \"18 Bíblias em português\") costumam",
               "  dizer que o código é livre, mas o texto continua sendo das editoras. Copiar de lá seria",
               "  redistribuir obra protegida sem autorização. As únicas que o site pode guardar são as de licença",
               "  livre ou de domínio público, com o crédito mantido.", ""]
    (SAIDA / "LICENCAS.txt").write_text("\n".join(linhas), encoding="utf-8")
    total = sum(f.stat().st_size for f in SAIDA.rglob("*.js"))
    print(f"\n✅ assets/biblia/ pronto · {len(TRADUCOES)} traduções · {total / 1e6:.1f} MB no total")


if __name__ == "__main__":
    principal()

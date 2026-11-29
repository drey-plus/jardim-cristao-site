#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Monta o VERSÍCULO DO DIA do site:  assets/versiculos-data.js

O site mostra um versículo diferente a cada dia do ano, sozinho. A lista dos 366 dias fica em
    tools/biblia/versiculos-do-dia.txt        (uma linha por dia: é só trocar a referência)
e o texto de cada versículo é tirado da Bíblia guardada no site (assets/biblia/).

Como usar (na pasta do site):
    python3 tools/biblia/montar-versiculos.py

Não precisa de internet nem instalar nada. Se alguma linha estiver errada (dia repetido, versículo
que não existe, texto comprido demais), o programa avisa qual é e não grava nada.

✏️ O QUE DÁ PARA AJUSTAR AQUI
    TRADUCAO ... de qual tradução guardada no site vem o texto (o nome da pasta em assets/biblia/)
    MAXIMO ..... tamanho máximo do texto, em letras (para caber bem no cartão da página inicial)
"""
import datetime
import json
import re
import sys
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

RAIZ = Path(__file__).resolve().parents[2]
LISTA = Path(__file__).resolve().parent / "versiculos-do-dia.txt"
BIBLIA = RAIZ / "assets" / "biblia"
SAIDA = RAIZ / "assets" / "versiculos-data.js"

TRADUCAO = "nbv"
MAXIMO = 330


def ler_json_do_js(arquivo):
    texto = arquivo.read_text(encoding="utf-8")
    return json.loads(texto[texto.index("{", texto.index("=")):texto.rindex("}") + 1])


_livros = {}
def livro(codigo):
    """Os capítulos de um livro, lidos do arquivo que a página da Bíblia usa."""
    if codigo not in _livros:
        arquivo = BIBLIA / TRADUCAO / f"{codigo}.js"
        if not arquivo.exists():
            return None
        m = re.search(r"JC_BIBLIA\.livro\(\"[^\"]+\",\"[^\"]+\",(\[.*\]),(\{.*\})\);\s*$", arquivo.read_text(encoding="utf-8"), re.S)
        _livros[codigo] = json.loads(m.group(1))
    return _livros[codigo]


def principal():
    if not (BIBLIA / "indice.js").exists():
        sys.exit("❌ Falta a Bíblia do site (assets/biblia/). Rode antes:  python3 tools/biblia/montar-biblia.py")
    indice = ler_json_do_js(BIBLIA / "indice.js")
    nomes = {l[0]: l[1] for l in indice["livros"]}
    trad = next((t for t in indice["traducoes"] if t["id"] == TRADUCAO), None)
    if not trad:
        sys.exit(f"❌ A tradução “{TRADUCAO}” não está em assets/biblia/.")

    dias, erros, usadas = {}, [], {}
    for n, linha in enumerate(LISTA.read_text(encoding="utf-8").splitlines(), 1):
        linha = linha.split("#")[0].strip()
        if not linha:
            continue
        m = re.fullmatch(r"(\d\d)-(\d\d)\s+([0-9A-Z]{3})\s+(\d+):(\d+)(?:-(\d+))?", linha)
        if not m:
            erros.append(f"linha {n}: não entendi “{linha}” (o formato é  MÊS-DIA LIVRO CAPÍTULO:VERSÍCULO)"); continue
        dia, cod, cap, v1, v2 = f"{m.group(1)}-{m.group(2)}", m.group(3), int(m.group(4)), int(m.group(5)), int(m.group(6) or m.group(5))
        try:
            datetime.date(2024, int(m.group(1)), int(m.group(2)))          # 2024 é bissexto: aceita 29 de fevereiro
        except ValueError:
            erros.append(f"linha {n}: o dia {dia} não existe"); continue
        if dia in dias:
            erros.append(f"linha {n}: o dia {dia} aparece duas vezes"); continue
        caps = livro(cod)
        if caps is None or cod not in nomes:
            erros.append(f"linha {n}: não conheço o livro “{cod}”"); continue
        if not (1 <= cap <= len(caps)) or not (1 <= v1 <= v2 <= len(caps[cap - 1])) or v2 - v1 > 2:
            erros.append(f"linha {n}: {nomes[cod]} {cap}:{v1}{'-' + str(v2) if v2 != v1 else ''} não existe (ou junta mais de 3 versículos)"); continue
        texto = " ".join(caps[cap - 1][v - 1] for v in range(v1, v2 + 1)).strip()
        if not texto:
            erros.append(f"linha {n}: {nomes[cod]} {cap}:{v1} está vazio nesta tradução"); continue
        if len(texto) > MAXIMO:
            erros.append(f"linha {n}: {nomes[cod]} {cap}:{v1}{'-' + str(v2) if v2 != v1 else ''} tem {len(texto)} letras (o máximo é {MAXIMO}); escolha um trecho menor")
        faixa = f"{v1}-{v2}" if v2 != v1 else str(v1)
        chave = f"{cod}.{cap}.{faixa}"
        if chave in usadas:
            erros.append(f"linha {n}: {nomes[cod]} {cap}:{faixa} já foi usado no dia {usadas[chave]}")
        usadas[chave] = dia
        dias[dia] = [chave, f"{nomes[cod]} {cap}:{faixa}", texto]

    ano = [(datetime.date(2024, 1, 1) + datetime.timedelta(days=i)).strftime("%m-%d") for i in range(366)]
    faltando = [d for d in ano if d not in dias]
    if faltando:
        erros.append(f"faltam {len(faltando)} dia(s): {', '.join(faltando[:12])}{'…' if len(faltando) > 12 else ''}")
    if erros:
        sys.exit("❌ A lista tem problemas. Nada foi gravado.\n   " + "\n   ".join(erros))

    dados = {"traducao": {"id": trad["id"], "sigla": trad["sigla"], "nome": trad["nome"]}, "dias": {d: dias[d] for d in ano}}
    SAIDA.write_text(
        "/* =========================================================\n"
        "   VERSÍCULO DO DIA — um para cada dia do ano (o site escolhe sozinho o de hoje).\n"
        "   Arquivo gravado por tools/biblia/montar-versiculos.py a partir de tools/biblia/versiculos-do-dia.txt.\n"
        f"   Texto: {trad['credito']}\n"
        f"   Licença: {trad['licenca']} ({trad['licencaUrl']}).\n"
        "   Cada dia: [endereço do trecho na página da Bíblia, referência, texto]\n"
        "   ========================================================= */\n"
        "window.SITE_VERSICULOS = " + json.dumps(dados, ensure_ascii=False, indent=0).replace("[\n", "[").replace("\n]", "]").replace('",\n"', '", "') + ";\n",
        encoding="utf-8")
    maior = max(dias.values(), key=lambda d: len(d[2]))
    print(f"✅ {SAIDA.relative_to(RAIZ)} gravado · {len(dias)} dias · texto da {trad['nome']} · {SAIDA.stat().st_size / 1024:.0f} KB"
          f" · o mais comprido: {maior[1]} ({len(maior[2])} letras)")


if __name__ == "__main__":
    principal()

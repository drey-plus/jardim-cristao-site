# Igreja Evangélica Jardim Cristão — site oficial

Site da igreja, publicado na **Vercel** em **https://jardimcristao.com.br**.

Este repositório é **privado**: só a igreja (e quem ela autorizar) altera o que está aqui. Todo envio
para a branch `main` vira uma publicação automática no site.

---

## 1. O mapa do repositório

O site é **estático** (HTML, CSS e JavaScript puros): não existe build, nem etapa que possa falhar na
hospedagem. O que está na raiz é exatamente o que o visitante recebe.

| Onde | O que é |
|---|---|
| `*.html` (11 páginas) | O site: `index`, `sobre`, `sermoes`, `biblia`, `eventos`, `dizimos-e-ofertas`, `contato`, `testemunhos`, `privacidade`, `termos` e `404` |
| `assets/` | Estilos, JavaScript, imagens, fontes, Bíblia (`assets/biblia/`), vídeos e dados (`site-data.js`, `versiculos-data.js`, `videos-data.js`) |
| `api/` | Três funções da Vercel: `/api/videos` (canais do YouTube), `/api/testemunhos` (playlist) e `/api/instagram` (reels dos pastores — precisa de token da Meta, veja `COMO-CONECTAR-INSTAGRAM.md`) |
| `manifest.webmanifest`, `sw.js` | Instalar como app e abrir sem internet |
| `vercel.json` | Cabeçalhos (segurança e cache) — **não** tem build |
| `robots.txt`, `sitemap.xml`, `404.html` | Busca no Google e página de erro |
| `tools/` | Ferramentas de conferência e geradores (Python e Node) — **não vão para o ar** |
| `.github/workflows/` | Conferências automáticas a cada envio |
| `COMO-EDITAR.md`, `00-LEIA-ME.txt`, demais `.md` | Documentação interna para quem mantém o site — **não vão para o ar** |

## 2. Ver o site no computador

```bash
python3 -m http.server 8000     # abra http://localhost:8000
```

## 3. Conferir antes de enviar

```bash
python3 tools/validate.py         # tags, links, âncoras, palavras, Bíblia, Confissão de Fé
node tools/verificar.js           # arquivos, sintaxe e JSON
node tools/conferir-vercel.js     # o que a Vercel publica × o que o site pede
node tools/runtime-test.js        # scripts rodando de verdade (jsdom)
node tools/testar-biblia.js       # leitor da Bíblia
node tools/testar-youversion.js   # chave do YouVersion (API simulada)
node tools/testar-videos.js       # atualização dos vídeos
```

Os três últimos precisam do `jsdom` uma vez:

```bash
cd tools && npm install
```

Ou tudo de uma vez: `cd tools && npm run conferir`.

## 4. Publicar

**Pelo GitHub (recomendado — publica sozinho a cada envio):** Vercel → **Add New → Project →
Import Git Repository** → `drey-plus/jardim-cristao-site` → **Deploy**. A partir daí, todo merge na
`main` cai no ar sem ninguém apertar nada.

**Pelo arquivo (quando não dá para conectar o GitHub):**

```bash
python3 tools/empacotar-publicacao.py     # gera jardim-cristao-publicar-AAAA-MM-DD.zip
```

O zip traz só o que vai para o ar (183 arquivos, ~4 MB), com `index.html` na raiz. Vercel →
**Add New → Project** → arraste o zip. Depois, em **Settings → Domains**, ligue o domínio.

1. trabalhe nesta branch e envie (`git push`);
2. abra o Pull Request e espere as conferências ficarem verdes (**Actions → Verificar site**);
3. faça o merge na `main` → a Vercel publica sozinha em poucos segundos;
4. confira no site publicado: uma página qualquer, `https://jardimcristao.com.br/api/videos` e o
   service worker (aba **Application → Service Workers** no navegador).

Como o site é servido sem build, um erro de JavaScript **não derruba a publicação** — ele aparece no
navegador. Por isso as conferências acima rodam antes de todo merge.

## 5. Domínio, e-mail e Google

- **Domínio:** `jardimcristao.com.br` (sem acento — DNS não aceita “ã”), registrado no Registro.br e
  com DNS na **Cloudflare**.
- **E-mail:** `contato@jardimcristao.com.br`, no **Zoho Mail** (registros MX e DKIM na Cloudflare).
- **Busca:** Google Search Console com o `sitemap.xml` enviado.
- Passo a passo completo (com os registros de DNS e os botões, em inglês): **`COMO-EDITAR.md` →
  “🌐 Colocar no domínio jardimcristao.com.br”**.

## 6. O que **nunca** vai para o ar

As regras estão em `.vercelignore`: `tools/`, `.github/`, os `.md`, `00-LEIA-ME.txt`, `node_modules/`
e cópias de trabalho. Depois de mexer nesse arquivo, rode **`node tools/conferir-vercel.js`** — ele
avisa se alguma imagem, folha de estilo ou dado que o site usa ficou de fora (esse é o erro que não
aparece no computador e aparece só no site publicado).

## 7. Regras de conteúdo do site

- Dízimos e ofertas — nunca “doação”;
- o lema “Um lugar de fé, cura e restauração” é declaração de fé, não promessa de resultado;
- nenhum script de terceiros sem atualizar a Política de Privacidade;
- a Bíblia guardada aqui só inclui traduções de licença livre (NBV e BLT), com o crédito mantido;
- nada de raspar conteúdo de terceiros com login.

Detalhes, frases proibidas e o porquê de cada uma: `COMO-EDITAR.md` e `CHECKLIST-GOOGLE-AD-GRANTS.md`.

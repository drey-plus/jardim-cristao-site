# ✏️ Como editar o site — Igreja Evangélica Jardim Cristão

Este site foi feito de propósito para ser **fácil de manter sem programador**.
É um site estático (HTML + CSS + JS puro), então funciona em qualquer hospedagem
gratuita ou paga que aceite arquivos simples. Nada é carregado de outros sites ao
abrir as páginas: as letras, as imagens e os ícones ficam na própria pasta.
Publicado na **Vercel** (a hospedagem escolhida), ele ganha um extra: os vídeos
novos dos canais dos pastores aparecem sozinhos — veja “Mensagens”, mais abaixo.

## 🗂️ Mapa dos arquivos

| Arquivo | O que controla |
|---|---|
| `assets/site-data.js` | **Painel principal**: nome da igreja, telefone/WhatsApp, endereço, redes sociais, menu, **horários dos cultos** e a lista do **versículo do dia**. Mudou aqui → mudou em TODAS as páginas. |
| `index.html` | Página inicial: carrossel de destaques, os dois cartões dos canais, agenda semanal, quem somos, pastores, versículo do dia + vídeos + contato, ação social, endereço, app |
| `sobre.html` | **Confissão de Fé** (visão teológica, missão, visão, valores e os 12 artigos — texto oficial), história, liderança e dados de registro (CNPJ etc.) |
| `sermoes.html` | Mensagens: os vídeos dos canais dos pastores no YouTube |
| `eventos.html` | Agenda: cultos da semana e encontros mensais |
| `dizimos-e-ofertas.html` | Dízimos e Ofertas: o que cremos (artigo 9 da Confissão), chave PIX e Jardim Solidário |
| `contato.html` | Endereço, mapa, telefones, redes e formulário que abre o WhatsApp |
| `privacidade.html` | Política de Privacidade (LGPD) — **obrigatória p/ Ad Grants** |
| `termos.html` | Termos de Uso — **obrigatória p/ Ad Grants** |
| `assets/videos-data.js` + `assets/videos/` | A **cópia** da lista e das capas dos vídeos guardada no site. **Gravada sozinha** por `tools/atualizar-videos.py` (veja abaixo) |
| `api/videos.js` | **Vídeos sempre em dia**: no site publicado na Vercel, busca no YouTube a lista dos vídeos mais recentes. Os canais ficam no começo do arquivo (`CANAIS`) |
| `vercel.json` + `.vercelignore` | Ajustes da hospedagem Vercel: o primeiro libera as capas dos vídeos novos; o segundo deixa os materiais internos fora do ar |
| `assets/styles.css` | Cores, letras e visual (só mexer se quiser mudar o desenho do site) |
| `assets/app.js` | Menu, rodapé, carrossel, próximo culto, vídeos e formulário (não precisa editar) |
| `assets/logo.png` / `assets/logo-branco.png` | **Logo oficial** (colorido e versão clara, usada sobre o azul) |
| `assets/simbolo-claro.png` | O anel com folhas do logo, usado como enfeite sobre o azul |
| `assets/fotos/` | Foto do altar (`altar.jpg`, `altar-900.jpg`) e dos pastores |
| `assets/depoimentos/` | Fotos dos depoimentos |
| `assets/qr-pix.png` | QR Code do PIX (página de dízimos e ofertas) |
| `assets/fonts/` | A letra do site (Montserrat) e a licença dela |
| `manifest.webmanifest` + `sw.js` | Permitem “instalar” o site como app no celular. O `sw.js` guarda as páginas para abrir sem internet: as fotos e fontes vêm da cópia guardada, e o texto (html, css, js) vem sempre da internet — é o que faz uma alteração aparecer na visita seguinte |

## 🔁 O que muda onde — receita rápida

0. **Menu do topo** → `assets/site-data.js`, lista `nav`: cada linha é
   `{ label, href, key, icone }`. O `key` é o que marca o item como “página atual” — para
   isso a página precisa de `data-active="<key>"` no `<header class="site-header"
   id="site-header">`. Ícones disponíveis: `home`, `igreja`, `play`, `book`, `heart`,
   `calendar`, `oferta`, `chat`, `pin`, `hands`, `users`, `clock`, `music`… (a lista completa
   está em `ICONS`, no começo de `assets/app.js`). O menu do celular sai da mesma lista.

1. **Telefone, WhatsApp, endereço, Instagram/YouTube/TikTok, nome da igreja**
   → `assets/site-data.js`. Os textos entre aspas são os valores. Ex.:
   `whatsappUrl: "https://wa.me/5511940648697"`
   (alguns botões também têm o link gravado dentro do `.html` — busque por `wa.me` com Ctrl+F e troque todos).

2. **Horários de culto** (dom 10h e 18h · qua e sex 19h30) — três lugares:
   - `assets/site-data.js` → lista `cultos` (é dela que sai o **“Próximo culto”** do topo) e o resumo `horarioRodape`;
   - os blocos da agenda em `index.html` e `eventos.html` (cada culto é um `<li class="agenda-item" data-culto="dia-hora">`);
   - os textos soltos: procure o horário antigo com Ctrl+F em `index.html` (carrossel), `contato.html` (inclusive as opções do formulário) e `dizimos-e-ofertas.html`, e no bloco `openingHoursSpecification` no topo do `index.html`.

   Depois rode `python3 tools/validate.py`: ele avisa se a agenda das páginas ficar diferente da lista do `site-data.js`.

3. **Mensagens (vídeos do YouTube)** — o site mostra os vídeos mais recentes dos canais dos pastores.
   - **No site publicado na Vercel não é preciso fazer nada.** A cada visita, a página
     pergunta ao próprio site (`api/videos.js`) quais são os vídeos do momento, e ele
     consulta os canais no YouTube no máximo a cada meia hora. Um vídeo novo aparece em
     até cerca de uma hora depois de publicado, em qualquer dia da semana.
   - O site também guarda uma **cópia** da lista e das capas (`assets/videos-data.js` e
     `assets/videos/`). É ela que aparece assim que a página abre: no PDF de prévia,
     em outras hospedagens e quando o YouTube está fora do ar. Para refazer a cópia
     (com internet): `python3 tools/atualizar-videos.py` (na primeira vez:
     `pip install pillow`; precisa também do Node.js). **Rode sempre antes de publicar o
     site de novo.** Sem computador preparado, dá para fazer pelo próprio GitHub: aba
     **Actions** → **Atualizar a cópia dos vídeos** → **Run workflow** — o fluxo baixa a
     lista e as capas e grava em `assets/videos-data.js` e `assets/videos/` (é o
     `.github/workflows/atualizar-videos.yml`).
   - O vídeo que entra sozinho aparece **sem a duração** no cartão até a cópia ser refeita
     (a lista pública do YouTube não informa a duração). A capa dele vem pelo serviço de
     imagens da Vercel, liberado em `vercel.json`.
   - A página Mensagens **não tem mais** o bloco “Mensagens mais Recentes” com o botão
     “Assistir aqui”: ele saiu a pedido da igreja em 28/11/2026. As mensagens longas continuam
     nos links dos canais (no topo de cada trilho), nos dois cartões da home e no canal de cada
     pastor. Para o player voltar, ele está no histórico do git (bloco `<!-- ASSISTIR AQUI -->`
     de `sermoes.html`) — o `app.js` continua sabendo montá-lo.
   - **Assistir sem sair do site**: um toque em qualquer cartão de vídeo (mensagem, lista,
     ou vídeo curto) abre o vídeo numa janela por cima da página, no
     `youtube-nocookie`. Nada é carregado do YouTube antes do toque, então a página continua
     leve; ao fechar (X ou Esc), o vídeo para e o foco volta para o cartão. O cartão continua
     sendo um link de verdade: com Ctrl/Cmd, com o botão do meio ou sem o programa, o YouTube
     abre normalmente em outra aba. Quem preferir, tem o atalho “Abrir no YouTube” na janela.
   - **Vídeos curtos (Shorts)** aparecem na página Mensagens em dois trilhos: “Palavras do
     Pr. Diego Cotrim” (os do canal dele) e “Palavras da Pra. Carolina Cotrim”. Ambos saem de
     `pastor.shorts` e `pastora.shorts` — do `api/videos.js` no site publicado e da cópia
     fora dele. Se a cópia estiver sem os curtos de alguém, o trilho mostra o aviso
     “ficam no canal”; rode `python3 tools/atualizar-videos.py` com internet para gravá-los.
   - Os títulos vêm do YouTube; o site só troca as MAIÚSCULAS por maiúscula no começo da
     frase. Com a atualização automática, um título novo entra no site sem ninguém revisar
     (veja “Títulos dos vídeos” no `CHECKLIST-GOOGLE-AD-GRANTS.md`).
   - Para trocar um canal ou a quantidade de vídeos: lista `CANAIS`, no começo de
     `api/videos.js` (vale para a cópia e para o site publicado). Hoje ela traz **10**
     vídeos longos do Pr. Diego. A página **Mensagens** mostra só os **vídeos curtos**, em dois trilhos (um de cada
     pastor) — o bloco “Mensagens mais Recentes” e a lista de vídeos ao lado dele saíram a
     pedido da igreja (28/11/2026) e estão no histórico do git se um dia voltarem.
     A página **inicial** mostra
     as mensagens em **dois cartões**, logo ao lado do carrossel: um do canal do Pr. Diego (o
     vídeo mais recente, “Assista à mensagem mais recente”) e um da Pra. Carolina (o vídeo curto
     mais recente, com o título dele). Não há título de seção em cima deles — a página Mensagens
     é que reúne os vídeos. A home **não** tem mais o cartão de Dízimos e Ofertas: quem quiser
     contribuir vai pela aba “Dízimos e Ofertas” (a chave PIX e o QR estão lá). Na Agenda, os
     botões embaixo dos cultos são **Ver no mapa** e **Copiar endereço**. No cartão “Nosso
     Endereço” (foto do altar), os botões são **Como chegar** (abre o Google Maps) e
     **Copiar endereço** — não há mais o rótulo “Como chegar” solto acima deles.
   - **Para tirar um vídeo do site** (sem apagar nada do canal): cole o código dele em
     `videosOcultos`, em `assets/site-data.js` — é o trecho depois de `watch?v=` no endereço
     do vídeo. O vídeo some dos cartões e dos trilhos, tanto na lista que vem do YouTube
     quanto na cópia guardada, e continua no canal normalmente. Para ele voltar, apague a linha.
   - Em outra hospedagem a atualização automática não existe: o site funciona normalmente,
     com a cópia, e os vídeos novos entram quando a cópia é refeita e o site é publicado de novo.

4. **Carrossel de destaques** (topo da página inicial)
   → `index.html`: cada `<article class="slide">` é um destaque. Para criar outro, copie um bloco
   inteiro e troque etiqueta, título, texto e botões. Com foto: `class="slide slide--foto"` e uma
   `<img class="slide-bg" …>`; sem foto: `class="slide slide--arte"`.

5. **Versículo do dia** → `assets/versiculos-data.js`, lista `dias`: um versículo para cada dia
   do ano, na chave `"MM-DD"` (ex.: `"01-01"`). Cada linha traz `[trecho, referência, texto]`.
   **Não edite esse arquivo à mão**: ele é gerado. A lista legível, um dia por linha, está em
   `tools/biblia/versiculos-do-dia.txt` — troque a referência do dia e rode
   `python3 tools/biblia/montar-versiculos.py` (o programa confere se o versículo existe, se não
   repetiu e se o texto cabe no cartão).
   O ano é dividido em **temas gerais**, um por mês (começar com Deus, amor, fé e confiança, a cruz
   e a ressurreição, família e sabedoria, oração e presença de Deus, coragem, louvor, a Palavra,
   graça e identidade, gratidão e esperança, a vinda de Jesus). A lista aceita qualquer tema — é só
   trocar a referência do dia.
   O site escolhe o dia sozinho, pelo fuso de São Paulo, e troca à meia-noite mesmo com a página
   aberta. Os textos vêm da Bíblia que já está no site: sem internet e sem depender de serviço de
   terceiros. Hoje na tradução Nova Bíblia Viva (Creative Commons — o crédito fica no topo do
   arquivo e não deve ser removido). Evite versículos que, soltos, soem como promessa de cura ou
   de ganho financeiro (veja “Palavras que o site não usa”, mais abaixo).

6. **Logo** (já aplicada — arte oficial)
   → para trocar, substitua `assets/logo.png` (colorido, fundo transparente) e
   `assets/logo-branco.png` (letras brancas, usado no topo e no rodapé azuis).
   O ícone da aba/app é `assets/favicon.png`, `assets/icon-512.png` e `assets/apple-touch-icon.png`.

7. **Fotos dos pastores** → `assets/fotos/pastor-diego.jpg` e `assets/fotos/pastora-carolina.jpg`
   (quadradas, 480 × 480) e as miniaturas `…-p.jpg` (112 × 112). Hoje são as fotos de perfil
   dos canais deles no YouTube; para trocar, salve as novas com os mesmos nomes.

8. **E-mail oficial** (recomendado no @dominio da igreja)
   → `assets/site-data.js`, campo `email: ""` — preencha quando existir.

9. **Chave PIX** (já aplicada: CNPJ 48.053.320/0001-36)
   → `dizimos-e-ofertas.html` e `index.html`: troque o texto e o atributo `data-copy="..."` dos botões
   “Copiar”. O QR Code é `assets/qr-pix.png`. Teste uma transferência pequena antes de divulgar!

10. **Depoimentos**
    → `sobre.html` e `testemunhos.html`: copie um bloco
    `<figure class="testi">…</figure>`, troque texto, nome, profissão e a foto
    (salve em `assets/depoimentos/`, quadrada, ~280×280 px). A página inicial
    não tem mais a seção de depoimentos. O bloco aparece em **dois** lugares, e
    sempre igual nos dois: em `sobre.html` (resumo, com o link “Ver todos os
    depoimentos”) e em `testemunhos.html` (logo abaixo dos vídeos, completo).

    **Testemunhos em vídeo entram sozinhos**, como os vídeos da aba Mensagens:
    - o jeito mais organizado é criar uma **playlist** de testemunhos no YouTube e colar o código
      dela na variável `TESTEMUNHOS_PLAYLIST` (Vercel → Settings → Environment Variables) —
      tudo o que entrar na playlist aparece no site;
    - sem playlist, o site pega os vídeos dos canais dos pastores que tenham **“testemunho”**
      ou **“depoimento” no título** (a lista do YouTube mostra os 15 vídeos mais novos de cada
      canal, então vídeo antigo precisa estar na playlist);
    - o clique abre o vídeo **dentro do site**, igual à aba Mensagens. Sem nada publicado, a
      página mostra os relatos de `assets/testemunhos-data.js` e um convite aos destaques do
      Instagram do Pr. Diego.
    - **quer ver como os cartões vão ficar antes de existir vídeo?** abra a página com
      `testemunhos.html?previa=1` no endereço. Aparecem seis cartões de exemplo, com a capa das
      fotos do site, uma faixa avisando que são exemplos e o selo “exemplo” em cada um. Essa
      visualização não é indexada pelo Google e **não aparece** para quem abrir a página sem o
      `?previa=1` — serve só para aprovar o visual.

### Por que os testemunhos do Instagram não entram sozinhos

O Instagram **não permite** ler nem mostrar os *destaques* (highlights) de um perfil em outro site:

- a página do destaque (`instagram.com/stories/highlights/…`) só abre **com login**, dentro do
  aplicativo ou no navegador logado — para qualquer programa de fora ela responde erro;
- não existe API pública para destaques (nem a API oficial do Instagram para empresas os expõe), e
  não há código de incorporação como o do YouTube;
- programas que “baixam” destaques por fora pedem a senha de alguém e vão contra os termos do
  Instagram — não é um caminho seguro nem gratuito.

**O que o site faz:** os reels que o Pr. Diego reconheceu como testemunhos aparecem na própria
página Testemunhos, logo abaixo dos vídeos do YouTube, e abrem dentro do site (a lista está em
`assets/testemunhos-data.js` → `TESTEMUNHOS.instagram`). O **destaque** não é mais usado na página:
nem link, nem faixa. Não faz falta — o Instagram não abre destaque fora do aplicativo, e os mesmos
vídeos já estão na lista.

**Se a igreja quiser os vídeos dentro do site (sem YouTube):** o caminho é hospedar o arquivo —
o Pr. Diego tem os originais no celular (são vídeos dele). Nesse caso, mande os MP4 e eles entram em
`assets/videos/`, com uma linha cada em `assets/testemunhos-data.js`
(`{ titulo: "…", data: "AAAA-MM-DD", video: "assets/videos/nome.mp4" }`). Antes de subir, comprima
para ~1 MB por minuto (vertical de 60 s fica entre 1 e 2 MB) — vídeo grande deixa o site lento e
pesa no Git. **Não é automático**: cada testemunho novo precisa do arquivo + da linha.

**O caminho automático de verdade é o YouTube.** Quando o testemunho é publicado como vídeo (ou
Short) no canal do pastor com “testemunho”/“depoimento” no título, ou entra na playlist
`TESTEMUNHOS_PLAYLIST`, ele aparece no site sozinho em poucos minutos. Na prática: gravar/baixar o
story e subir no YouTube é o único passo manual — depois disso, o site se atualiza sem ninguém
mexer.

**Instagram (é o que a página usa hoje).** A página Testemunhos tem uma lista com os reels que o
Pr. Diego reconheceu como testemunhos. Para acrescentar um: abra o reel, copie só o pedaço do
endereço que vem depois de `/reel/` (no `instagram.com/reel/DceAjEXxlq9/` é `DceAjEXxlq9`) e ponha
uma linha em `assets/testemunhos-data.js`, na lista `TESTEMUNHOS.instagram`:

```js
{ code: "DceAjEXxlq9", data: "2026-08-25" }   // data = dia em que o vídeo foi publicado
// { code: "CODIGO", data: "AAAA-MM-DD", semPlayer: true }   // post que não toca no Instagram
```

**Se um post não tocar no player do Instagram** (foto com áudio, restrição da Meta, post antigo),
acrescente `semPlayer: true` naquela linha: o cartão passa a ser um convite colorido “Ver no
Instagram”, em vez de um player que não responde. Para voltar a tentar o player, apague o
`semPlayer`.

Cada reel aparece **já com o player do Instagram**, num trilho com setas (um cartão ao lado do
outro): a pessoa toca no play do vídeo que quiser, sem sair da página. O endereço é o da
incorporação oficial (`instagram.com/reel/CODE/embed/?cr=1&v=14&wp=…`); o quadro é montado com 430 px
e encolhido com `transform` para caber no cartão, então o player aparece inteiro, com o botão de
play. **De propósito, sem o script `embed.js`**: ele devolve um cartão largo que fica espremido numa
janela em pé (foi o que aconteceu na primeira tentativa). Os players levam `loading="lazy"` — só
carregam quando o trilho chega perto da tela, e é por isso que a Política de Privacidade diz que o
Instagram é chamado quando a pessoa chega à seção de testemunhos.

**O que o Instagram não deixa fazer:** o vídeo **começar sozinho**. Não existe “autoplay” no player
do Instagram (o do YouTube tem) — a pessoa precisa tocar no ▶. Para tocar sem toque nenhum, só com o
vídeo hospedado (MP4) ou no YouTube. Para tirar um, apague a linha. **Nada entra sozinho**: o Instagram não
tem um feed público como o do YouTube, então a lista é sempre à mão.

11. **Instagram dos pastores** — **desligado em 29/11/2026**: a seção “Também no Instagram”
    saiu da aba Mensagens porque ainda não havia vídeo nela. O programa `api/instagram.js`
    continua pronto no repositório (veja `COMO-CONECTAR-INSTAGRAM.md` para religar).
    Quando ligado, entra sozinho pelo programa `api/instagram.js`, que lê os perfis pela API oficial da Meta.
    Para ligar, siga **`COMO-CONECTAR-INSTAGRAM.md`** (uma vez só: conta profissional + Página do
    Facebook + token na Vercel). Enquanto não estiver ligado, aparecem os cartões de
    `assets/instagram-data.js` e o botão “Ver os vídeos no Instagram”.
    Termina em **55 dias**: renove o token para os vídeos não pararem de atualizar.

12. **Menu com ícones** → `assets/site-data.js`, lista `nav` (nome, página e desenho de cada item).

13. **Redes sociais (topo e rodapé)** → `assets/site-data.js`, lista `redes`. Tem **um ícone por
    rede** nos dois lugares — no topo e no rodapé — e o ícone abre a lista dos perfis daquela rede
    (Instagram: igreja, Pr. Diego e Pra. Carolina; YouTube: os dois canais), para a pessoa escolher.
    Rede com um perfil só (TikTok) vai direto, sem lista. No rodapé a lista abre para cima, para
    não sair da tela. O WhatsApp do topo vai direto para a conversa da igreja. O botão “Planeje sua visita” saiu do topo — ele continua no
    carrossel da home, no menu do celular e no fim das páginas.
    Os três círculos aparecem no computador e no tablet; no celular bem estreito (até 560px de
    largura) a barra azul fica só com o WhatsApp e o ☰, e os perfis viram fichas dentro do menu.
    Todo link para fora (WhatsApp, Instagram, YouTube, mapa) abre em outra aba; se o navegador
    bloquear a aba nova — o que acontece quando o site é visto dentro de outra página, como uma
    prévia —, o link abre na mesma aba, então o clique nunca fica sem resposta.
    Para mudar em que largura eles somem, procure em `assets/styles.css` os blocos
    `@media (max-width:1180px)`, `@media (max-width:1080px)` e `@media (max-width:560px)`.

14. **Cores** → topo de `assets/styles.css` (`:root`). Paleta atual: azul-safira do altar
    (`--safira` e os tons `--azul-…`), verde-folha do logo (`--folha`, usado nos traços e
    etiquetas) e âmbar das luzes do altar (`--ambar`, usado nos botões sobre o azul).

15. **Ícones nas páginas** → `<span data-ic="pin"></span>` vira um desenho. Os nomes disponíveis
    estão na lista `ICONS`, no começo de `assets/app.js` (pin, calendar, oferta, hands, whatsapp…).

## 📖 Bíblia: que traduções podem entrar (e quais não podem)

O leitor de `biblia.html` trabalha com duas camadas, e a diferença entre elas é **licença**:

| Camada | O texto fica no site? | Quais traduções | Licença |
|---|---|---|---|
| **Guardadas no site** (`assets/biblia/<sigla>/`) | Sim, um arquivo por livro | **NBV** (Bíblia toda) e **BLT** (Novo Testamento) | Creative Commons BY-SA 4.0 |
| **Pelo YouVersion** (só com a chave da igreja) | Não — o capítulo é pedido à API na hora | as que a igreja aceitar a licença no painel | a licença de cada editora |

**Regra prática:** só entra em `assets/biblia/` o texto cuja licença permita copiar e redistribuir
(domínio público ou Creative Commons). ARA, ARC, NAA, NTLH, NVI, NVT, A21, AVM, VFL e as demais
pertencem às editoras: guardar o texto delas no site — inclusive em coleções de JSON que circulam
no GitHub dizendo “código livre” — é redistribuir obra protegida sem autorização.

**Para acrescentar uma tradução de licença livre** (passo a passo):

1. ache o código dela no eBible.org (ex.: `porblt` para a BLT — https://ebible.org/find/details.php?id=porblt);
2. abra `tools/biblia/montar-biblia.py` e acrescente um bloco em `TRADUCOES` com `id`, `ebible`,
   `sigla`, `nome`, `resumo`, `credito`, `licenca`, `licencaUrl` e `site` — copie um bloco vizinho;
3. rode `python3 tools/biblia/montar-biblia.py` (ele baixa o texto, grava `assets/biblia/<id>/`,
   atualiza `indice.js` e o `LICENCAS.txt` — não edite esses dois à mão);
4. rode `python3 tools/validate.py` e `node tools/testar-biblia.js` para conferir.

**A página não lista outras traduções.** A seção “Outras traduções” saiu a pedido da igreja: a
página tem só as duas guardadas aqui (NBV e BLT) e as que a chave do YouVersion liberar. Não existe
mais lista fixa de editoras em `assets/biblia/indice.js` — quem monta a lista “Pelo YouVersion” é a
própria API, na hora.

### Para ler as traduções licenciadas dentro do site — chave do YouVersion (gratuita)

O caminho legal e sem custo para ARA, ARC, NVI, NTLH, NVT, A21 e companhia abrirem **dentro** do
leitor é a **Plataforma YouVersion** — o mesmo acervo do aplicativo da Bíblia, com a autorização de
cada editora. O site já conversa com ela (`assets/biblia.js`); falta só a chave.

1. **Criar a conta da igreja** em <https://platform.youversion.com> (pode entrar com a conta Google
   da igreja). Não há cobrança: o acesso é gratuito.
2. **Registrar o aplicativo**: nome “Site Igreja Evangélica Jardim Cristão”, tipo **Web/Website**.
   O painel devolve uma **App Key** — é uma chave do tipo *pública*, feita para usar no navegador.
3. **Aceitar as licenças**: no aplicativo, abra a parte de **licenças/permissões** e aceite, uma por
   uma, as traduções que a igreja quer liberar. Sem esse aceite a tradução aparece na lista, mas o
   servidor responde **403** ao pedir o texto — e o leitor mostra “falta aceitar a licença”.
4. **Colar a chave** em `assets/site-data.js`, campo `youversion.chave` (entre as aspas).
5. **Conferir o que ficou liberado**, sem precisar publicar nada:
   `node tools/conferir-youversion.js --chave SUA_CHAVE --testar`
   — ele lista as traduções em português, marca as que o site já oferece e tenta abrir João 1 em
   cada uma (✓ pode ler · ! falta aceitar · · não existe).
   Sem instalar nada: **Actions → “Conferir a chave do YouVersion”** (a chave vai no segredo
   `YVP_APP_KEY` do repositório, nunca no código).
6. **Enviar as mudanças** — a Vercel publica sozinha. No leitor, as traduções liberadas passam a
   aparecer em “Pelo YouVersion”, e o capítulo é pedido na hora.

**O que o leitor aproveita de cada resposta da API** (nada disso fica guardado no site):

| Na API | No leitor |
|---|---|
| `/v1/bibles?language_ranges[]=pt-BR` | a lista “Pelo YouVersion”, com o nome sem o prefixo “Português:” |
| `publisher_name` | o crédito “© editora” abaixo do texto (não depende mais da lista fixa) |
| `youversion_deep_link` | o link “licença” de cada tradução, apontando para a versão oficial |
| `/v1/bibles/<n>/index` → `books`, `chapters` | a lista de livros e o número de capítulos **daquela** tradução (edição só do Novo Testamento aparece certa) |
| `/index` → `text_direction` | `dir="rtl"` quando a tradução é da direita para a esquerda |
| `/passages/<livro.capítulo>` | o texto do capítulo |

Por isso as traduções do YouVersion não podem ter a lista de livros escrita à mão no site: quem diz
o que a edição tem é o índice da plataforma, e ele é pedido uma vez por tradução (fica só na memória
da página, não no `sw.js`).

**O que a plataforma exige** (ler antes de ativar):

- **uso não comercial**: o site precisa continuar gratuito — sem anúncio, sem assinatura, sem
  colocar a Bíblia atrás de pagamento, sem patrocínio;
- **não guardar o texto**: nada de salvar capítulos das traduções licenciadas no site ou no cache do
  aplicativo (por isso o leitor pede o capítulo a cada troca, e o `sw.js` deixa `/api/` de fora);
- **crédito**: o nome da editora e o © aparecem abaixo do texto — o leitor já faz isso;
- **limite de consultas**: a plataforma limita o ritmo e avisa pelo cabeçalho da resposta; se a chave
  for abusada, ela pode ser revogada no painel.

**Erros comuns:** `401` chave errada ou revogada · `403` licença daquela tradução não aceita ·
`404` capítulo/tradução inexistente · `429` consultas demais em pouco tempo.

### Outros caminhos gratuitos (e o que evitar)

- **Textos de licença livre, guardados no site**: é o que a NBV e a BLT fazem. Só entram os de
  domínio público ou Creative Commons — o passo a passo está acima, em “Bíblia: que traduções podem
  entrar”. Custo zero e sem intermediário; em troca, são poucas as traduções em português nessa
  condição.
- **API.Bible (Sociedade Bíblica Americana)**: plano gratuito com **5.000 consultas por mês** e até 3
  traduções licenciadas. É legal, mas exigiria um programa novo neste site (e um intermediário no
  servidor para esconder a chave). Só vale a pena se a YouVersion não liberar alguma tradução que a
  igreja queira muito.
- **Bíblia Livre (BLIVRE, CC BY 3.0) e Almeida 1911 (domínio público)**: também podem ser guardadas
  no site. Não estão no eBible.org, então precisariam de um importador próprio — dá para fazer, mas
  pede uma fonte oficial conferida antes.
- **❌ Não use** as coleções de JSON “18 Bíblias em português” do GitHub: o código é MIT, mas o texto
  continua sendo das editoras. Copiar dali é exatamente o tipo de uso que gera notificação e processo.

Os créditos das duas traduções guardadas ficam em `assets/biblia/LICENCAS.txt` (gerado junto com a
Bíblia). Abaixo do texto o leitor mostra só **uma linha**: tradução, © da editora, a licença com o
link e “créditos completos” — o texto legal inteiro vive no arquivo, para não empurrar a leitura
para baixo. Quem diz o que aparece ali é `creditos()`, em `assets/biblia.js`.

No leitor, as traduções guardadas aparecem como **botões na própria barra** (ao lado de Livro e
Capítulo), não numa lista suspensa. Se algum dia houver mais de oito traduções disponíveis — o que
só acontece com a chave do YouVersion ligada —, o leitor volta sozinho para a lista suspensa,
que ocupa menos espaço. Nada precisa ser ajustado à mão: é `botoesDasTraducoes()`, em
`assets/biblia.js`.

## 📱 App nas lojas (Apple e Google)

O site **já instala como app** no celular (ícone na tela de início, tela cheia e offline) —
custo zero, funciona hoje. Para aparecer na App Store e na Play Store existe um caminho com
custos, verificação de organização (D-U-N-S) e um risco real: app que é só o site embrulhado
é recusado pela Apple. O plano completo, com prazos, preços e as três opções, está em
**`APP-DA-IGREJA.md`**. O ícone 1024×1024 que as duas lojas pedem já está em
`assets/icon-1024.png`.

## 📈 Medição de audiência e de cliques (Google Analytics 4 / Google Ads)

O site já sabe avisar o Google — só falta colar os códigos. Tudo fica em
`assets/site-data.js`, no bloco `analytics`:

```js
analytics: {
  ga4: "",              // ex.: "G-ABC12DE3FG"  (Google Analytics 4)
  ads: "",              // ex.: "AW-123456789"  (Google Ads / Ad Grants)
  rotuloConversao: ""   // opcional: rótulo de uma conversão criada no Ads
}
```

- **Vazio = nada é carregado**: a página não fala com o Google, como sempre foi.
- Preenchido, o `assets/analytics.js` conta as visitas em todas as páginas e os cliques que
  importam (WhatsApp, telefone, e-mail, mapa e “Copiar chave PIX”); o formulário já manda
  `generate_lead` sozinho.
- Nada é medido para quem usa “Não rastrear” (DNT) no navegador, e o IP vai anonimizado.
- O passo a passo para achar os códigos, marcar os eventos principais e importar as conversões
  no Ads está em **`ANALISE-CLICKS-GOOGLE.md`**.

## 🚫 Palavras que o site não usa

**1. “Doação”, “doações”, “donativos”, “doar”.** A igreja não é uma ONG: recebe **dízimos e
ofertas**, que são adoração a Deus. O site inteiro usa “dízimos e ofertas” (menu, página
`dizimos-e-ofertas.html`, botões, rodapé, Termos de Uso), e os verbos são “ofertar”,
“contribuir” ou “entregar”. A única exceção é a frase da própria igreja para o Jardim
Solidário — “A natureza de Deus é inclinada a doar!” —, mantida como está no material da igreja.

**2. Promessa de cura ou de resultado.** O Google Ads e o Google Ad Grants não aceitam, nem nos
anúncios nem nas páginas do site, frases que prometam cura, solução de problemas ou retorno
financeiro (“receba a sua cura”, “cura garantida”, “oferte e receba em dobro”…). No site, cura,
libertação e bênção aparecem só como **declaração de fé**, com as palavras da Confissão, e há
avisos de que a igreja ora sem prometer resultados (em `contato.html` e nos itens 5 e 6
de `termos.html`). Os detalhes estão no `CHECKLIST-GOOGLE-AD-GRANTS.md`.

Depois de mexer em qualquer texto, rode `python3 tools/validate.py`: ele avisa
(`[PALAVRAS] …`), com a página e a linha, se uma dessas palavras ou uma frase de promessa
das mais comuns aparecer. Para liberar ou vigiar outra palavra, edite as listas
`PALAVRAS_QUE_O_SITE_NAO_USA`, `FRASES_PERMITIDAS` e `FRASES_DE_PROMESSA`, no fim do programa.

## 📜 Confissão de Fé (texto oficial da igreja)

A **visão teológica**, a **missão**, a **visão**, os **8 valores** e os **12 artigos** estão em
`sobre.html`, palavra por palavra como a igreja enviou. É nessa página que o texto oficial
“mora” no site: cada trecho está marcado com `data-oficial="…"` (por exemplo
`data-oficial="missao"`, `data-oficial="valor-3"`, `data-oficial="titulo-9"`, `data-oficial="art-9"`).

O documento que a igreja enviou está guardado, sem nenhuma alteração, em
`tools/confissao-de-fe-original.txt`. Ele serve de prova: o `tools/validate.py` compara
`sobre.html` com esse arquivo, palavra por palavra (títulos e referências bíblicas inclusive).

As outras páginas **citam** esse texto. Cada citação tem a marca `data-cita="…"` (o trecho
inteiro) ou `data-cita-trecho="…"` (um pedaço dele):

| Onde | O que cita |
|---|---|
| `index.html` — “Quem Somos” | Visão teológica e missão |
| `dizimos-e-ofertas.html` — “Dízimos e ofertas” | Artigo 9 (vida abundante, mordomia e fidelidade) |
| `eventos.html` — “Batismo e Santa Ceia” | Artigo 6 |
| `sermoes.html` — depois de “Nossos Canais” | Artigo 1 (as Escrituras Sagradas) |
| `contato.html` — perguntas frequentes | Artigo 8 inteiro e pedaços da visão teológica e dos artigos 6 e 9 |
| Rodapé de todas as páginas | Frase de apresentação: `assets/site-data.js`, campo `apresentacao` (essa não é conferida sozinha) |

**Se a Confissão de Fé mudar:** troque o texto em `tools/confissao-de-fe-original.txt`, depois
em `sobre.html`, depois nas páginas da tabela, e rode `python3 tools/validate.py`. Ele avisa
(`[CONFISSÃO] …`) se `sobre.html` ficar diferente do documento original e mostra a página e a
linha de qualquer citação diferente de `sobre.html`.

- **Novo artigo:** copie um bloco `<article class="artigo" id="art-12">…</article>` e troque o
  número nos cinco lugares (`id`, a bolinha, “Artigo 12:”, `titulo-12` e `art-12`).
- **Novo valor:** copie um `<li>` da lista `class="valores"` e aumente o número de `valor-8`.
- **Link direto para um artigo:** `sobre.html#art-9` (o artigo fica realçado ao chegar).
  A Confissão inteira: `sobre.html#cremos`; visão, missão e valores: `sobre.html#identidade`.
- Os textos **em volta** das citações (por exemplo, os parágrafos depois do artigo 9 em
  `dizimos-e-ofertas.html`) são sugestões escritas a partir da Confissão — não são texto oficial.
- **Cura, libertação e bênção:** no site elas aparecem só como declaração de fé, com as
  palavras da própria Confissão, e nunca como promessa de resultado. Ao escrever textos novos
  (e anúncios), mantenha esse cuidado — veja a nota no `CHECKLIST-GOOGLE-AD-GRANTS.md`.

## 📄 PDF de prévia (para a liderança aprovar)

- O arquivo fica em `apresentacao/jardim-cristao-previa-do-site.pdf`: capa,
  “como ler”, a lista **o que já é real × o que é sugestão**, todas as telas do
  site no celular e uma amostra no computador.
- **Mudou o site? Gere de novo** (na pasta do site):
  `python3 tools/previa-pdf/gerar_pdf.py`
  (na primeira vez: `pip install playwright img2pdf pypdf pillow numpy` e
  `python3 -m playwright install chromium`).
- Quando um texto de exemplo for confirmado pela igreja, tire-o da lista
  `SUGESTOES` (e, se for o caso, acrescente em `DADOS_REAIS`) no começo do
  arquivo `tools/previa-pdf/gerar_pdf.py` — é essa lista que aparece na página 3 do PDF.
- No PDF, o carrossel e os depoimentos do `sobre.html` aparecem inteiros (um item abaixo
  do outro), para a liderança ver todo o conteúdo.
- O Google Drive **não abre sites**, só guarda arquivos: por isso o que vai para
  o Drive é este PDF. Para um link navegável é preciso publicar o site (veja abaixo).

## 📦 Cópia do projeto em zip (para guardar ou levar para outro lugar)

- Na pasta do site: `python3 tools/exportar-zip.py` → cria em `exportar/` um zip
  leve (cerca de 3 MB) com o site, os guias e as ferramentas.
- `python3 tools/exportar-zip.py --completo` → inclui também `uploads/`
  (arquivos originais) e `apresentacao/` (PDF de prévia).
- **Mudou o site? Gere o zip de novo** — o anterior é apagado automaticamente.
- Para usar o zip: **extraia primeiro** e só depois abra o `index.html`. Aberto
  direto de dentro do zip, o site aparece sem cores e sem imagens.

## 🧪 Como ver e conferir as mudanças

Abra `index.html` com dois cliques (funciona até sem internet). Se preferir um
ambiente igual ao do site publicado — inclusive com os vídeos se atualizando
sozinhos —, rode na pasta do site:
`node tools/servidor-local.js` e abra `http://localhost:8080`.

Depois de mexer, rode as conferencias (na pasta do site). Se aparecer
"TUDO OK", pode publicar:

- `python3 tools/validate.py` — links, âncoras, imagens, estrutura, agenda, Confissão
  de Fé e as palavras que o site não usa (não precisa instalar nada);
- `node tools/verificar.js` — todo arquivo chamado pelas páginas, `url()` do CSS,
  lista do `sw.js`, sintaxe de cada `.js` e os JSON (`manifest`, `vercel.json`);
  esse roda sozinho no GitHub a cada envio (`.github/workflows/verificar.yml`);
- `python3 tools/empacotar-publicacao.py` — monta o **zip de publicação** (`jardim-cristao-publicar-AAAA-MM-DD.zip`,
  com `index.html` na raiz) para arrastar na Vercel quando o projeto não está ligado ao GitHub.
  A lista de arquivos vem do `conferir-vercel.js`, então o zip nunca fica diferente do site publicado;
- `node tools/conferir-vercel.js` — **o mais importante antes de publicar**: compara o que a
  Vercel vai publicar (arquivos versionados menos o `.vercelignore`) com o que as páginas pedem.
  Pega o erro que só aparece no ar — uma imagem, folha de estilo ou dado que ficou preso numa pasta
  ignorada. Também confere o `vercel.json`, a lista do `sw.js`, o `sitemap.xml`, o `robots.txt` e o
  `404.html`;
- `node tools/runtime-test.js` — menu, rodapé, próximo culto, versículo do dia, vídeos,
  carrossel e formulário, com os scripts rodando de verdade
  (na primeira vez: `npm install jsdom`);
- `node tools/testar-biblia.js` — sobe o servidor local e abre o leitor da Bíblia num
  navegador simulado: os 66 livros, as duas traduções guardadas, a ausência de atalhos para o
  YouVersion e o texto dos capítulos (também precisa do `jsdom`);
- `node tools/testar-youversion.js` — abre o leitor com a API do YouVersion **simulada** (duas
  traduções de teste, sem gastar consultas da chave): confere o nome limpo, os livros e os capítulos
  vindos do índice, o `dir`, o crédito com a editora, o aviso de licença não aceita
  e a volta para a NBV (também precisa do `jsdom`);
- `node tools/conferir-youversion.js --chave SUA_CHAVE` — confere a chave da Plataforma
  YouVersion e mostra quais traduções liberadas abrem dentro do site (só precisa rodar quando
  a chave for criada ou trocada);
- `node tools/testar-videos.js` — o programa que mantém os vídeos em dia
  (com `--ao-vivo`, consulta também o YouTube de verdade).

**Alterou algo e o site continua igual?** É o navegador guardando a versão antiga. Ao publicar
uma mudança, troque o número no topo do `sw.js` (`var CACHE = "jardim-v33";` → `v34`) e, na
primeira visita depois disso, a página se atualiza sozinha. Se ainda assim algo ficar velho,
recarregue com **Ctrl+Shift+R** (no Mac: **⌘+Shift+R**).

O que sobe para o ar está listado no `.vercelignore`: páginas `.html`, `assets/`
(inclusive `assets/biblia/`), `api/`, `sw.js`, `manifest.webmanifest`, `robots.txt` e
`vercel.json`. Ficam fora: `tools/`, `apresentacao/`, os `.md` e os arquivos soltos da raiz.

## 🔎 SEO pós-publicação (1 minutinho)

Quando o site estiver no seu domínio (ex.: `jardimcristao.org.br`), adicione em cada página, dentro do `<head>`, logo abaixo do `<meta name="description">`:

```html
<link rel="canonical" href="https://www.jardimcristao.org.br/NOME-DA-PAGINA.html">
```

(use a URL exata de cada página; na home fica só `.../`). Isso é recomendado para o Google Ads/Ad Grants.

## 📈 Medir o clique do formulário (conversão)

O botão **“Falar com a igreja no WhatsApp”** (página Contato → Planeja sua visita) já avisa
a conversão para quem estiver na página, **sem carregar nenhum script de terceiros**:

- `dataLayer.push({ event: "lead_whatsapp", formulario: "formulario_visita" })` — serve para o Google Tag Manager;
- `gtag("event", "generate_lead", …)` — GA4 / Google Ads;
- `fbq("track", "Lead")` — Meta Pixel;
- `window.JC_LEAD({ origem })` — se um dia quiser um gancho próprio.

Enquanto **nenhum** desses códigos estiver na página, nada sai do navegador (e nada fica guardado —
é o que a Política de Privacidade promete). Para medir de verdade, cole no `<head>` o código do
Google Tag Manager (ou do GA4/Pixel) e crie o evento de conversão com o nome `lead_whatsapp`
(ou `generate_lead` / `Lead`). A partir daí os cliques no botão passam a ser contados; o botão
também tem `data-evento="lead_visita"`, que serve de gatilho no GTM sem mexer em código.

⚠️ Se um dia entrarem scripts de terceiros (Analytics, Pixel, mapa embutido de verdade), atualize a
Política de Privacidade para dizer isso — ela hoje afirma que o site não guarda dados.

## 🌐 Colocar no domínio jardimcristao.com.br

**Primeiro, o acento.** Domínio na internet é só letra sem acento: o endereço é
**`jardimcristao.com.br`** (o “ã” não existe em DNS — o Registro.br não aceita, e nenhum site
funciona assim). Quem digitar “jardimcristão” no Google chega no mesmo lugar.

**O que já está pronto no código** (nada a fazer depois de apontar o domínio):

| Onde | O que tem |
|---|---|
| `<head>` das 11 páginas | `rel="canonical"`, `og:url`, `og:image` (1200×630 em `assets/og.jpg`) e `twitter:card` |
| `index.html` (JSON-LD) | `url`, `logo` e `image` com o endereço completo — é o que o Google usa no painel da igreja |
| `sitemap.xml` | as 10 páginas, com prioridade e frequência |
| `robots.txt` | libera o site inteiro, fecha `/api/` e aponta o sitemap |
| `manifest.webmanifest` | `start_url: "/"` — o app instalado abre na raiz |
| `404.html` | página de “não encontrado” com o menu e os atalhos, em vez do erro branco da hospedagem |

**Passo 1 — comprar o domínio (Registro.br, ~R$ 40/ano).**
1. <https://registro.br> → entre com a conta da igreja (ou crie uma, com o CNPJ);
2. procure `jardimcristao.com.br` → **Adicionar ao carrinho** → pague (Pix, cartão ou boleto);
3. ele fica ativo em poucos minutos. Guarde o login: é dele que saem os DNS e a renovação anual.

**Passo 2 — apontar para a Vercel.**
1. Vercel → o projeto do site → **Settings → Domains → Add**;
2. digite `jardimcristao.com.br` → **Add**;
3. a Vercel mostra dois caminhos. **O mais simples:** copiar os *nameservers*
   (`ns1.vercel-dns.com` e `ns2.vercel-dns.com`) e colar no Registro.br em
   **Painel → o domínio → DNS → Servidores DNS**;
   **o alternativo:** no painel de DNS do Registro.br, criar `A` para `@` → `76.76.21.21` e
   `CNAME` para `www` → `cname.vercel-dns.com`;
4. espere de 1 a 24 horas (normalmente menos de 1 hora). A Vercel emite o **HTTPS sozinha**.

**Passo 3 — e-mail `contato@jardimcristao.com.br`.** O domínio não vem com caixa de e-mail.
A opção gratuita é o **Zoho Mail** (plano Free: até 5 caixas, no domínio próprio): crie a conta,
adicione o domínio e cole no Registro.br os registros **MX** e o **TXT** de verificação que o Zoho
mostrar. Depois é só usar esse endereço — ele já aparece no rodapé, na Política de Privacidade e
nos Termos (campo `contato.email` em `assets/site-data.js`).

**Passo 4 — avisar o Google.** <https://search.google.com/search-console> → **Adicionar propriedade
→ Domínio** → `jardimcristao.com.br` → copie o `TXT` para o Registro.br → verifique →
**Sitemaps → enviar `sitemap.xml`**. Em 1–2 semanas a igreja começa a aparecer nas buscas por
“igreja no Jardim Paulista”, “igreja evangélica São Paulo” etc.

**Se um dia o domínio mudar**, procure e troque o endereço nestes arquivos:
`*.html` (canonical/og), `sitemap.xml`, `robots.txt` e `assets/site-data.js` (e-mail e links).

## 🚀 Como publicar (gratuito ou quase)

O Google Ad Grants **exige domínio próprio + HTTPS**. Opções:

- **Vercel (grátis) — a hospedagem escolhida para este site.** Só nela os vídeos
  novos aparecem sozinhos. Publica-se a pasta do site inteira: o arquivo
  `.vercelignore` já deixa os materiais internos fora do ar. No computador, com o
  Node.js instalado, rode na pasta do site `npx vercel` (na primeira vez ele pede
  para entrar na conta e criar o projeto) e, para colocar no ar, `npx vercel --prod`.
  O HTTPS é automático. Depois, conecte o domínio próprio (ex.:
  `jardimcristao.org.br`) — compra-se num registrador como Registro.br (~R$ 40/ano).
  **Para conferir depois de publicar:** abra `https://SEU-ENDERECO/api/videos` —
  deve aparecer a lista dos vídeos, em texto.
- **Cloudflare Pages / Netlify (grátis)**: arraste a pasta do site → eles dão HTTPS
  automático. O site funciona, mas sem a atualização automática dos vídeos.
- **Hospedagem tradicional** (UOL Host, HostGator etc.): suba os arquivos por
  painel/FTP e ative o SSL (geralmente gratuito, Let's Encrypt). Também sem a
  atualização automática dos vídeos.

Não use link de rede social ou subdomínio de terceiros (ex.:
`igreja.wixsite.com`) — o Ad Grants exige que o **domínio seja seu**.

**O que vai para o ar — e o que não vai.** Publique **somente**: os arquivos
`.html` da pasta principal, a pasta `assets/` inteira, `manifest.webmanifest`, `sw.js` e
`robots.txt` — e, na Vercel, também a pasta `api/` e o arquivo `vercel.json` (são
eles que mantêm os vídeos em dia). **Não publique** as pastas `uploads/` (imagens originais),
`tools/` (ferramentas), `apresentacao/` (PDF de prévia) e `exportar/` (cópias em zip), nem os arquivos
`.md` e o `00-LEIA-ME.txt` — são materiais internos. (Na Vercel, essa separação já
está feita pelo arquivo `.vercelignore` — e `node tools/conferir-vercel.js` mostra, arquivo por
arquivo, o que vai para o ar e o que fica de fora.)

Só no site publicado (com endereço `https://…`) o mapa aparece **dentro**
da página ao tocar em “Ver no mapa aqui”. Enquanto ele está aberto, um botão
**Voltar** (no canto do cartão, e a tecla Esc) tira o mapa e devolve o cartão
como era — ninguém precisa recarregar a página.

## ⚠️ Antes de publicar, revise sempre

Para o site ficar completo, vários textos foram escritos como **sugestão**. Eles
precisam ser confirmados ou trocados pelos dados verdadeiros da igreja:

- **Sobre** (`sobre.html`) — a história da igreja e a lista “O que esperar de um
  domingo”. (A Confissão de Fé, a missão, a visão e os valores já são o texto oficial.)
- **Agenda** (`eventos.html`) — os dias dos encontros mensais (Santa Ceia no 1º
  domingo e Jardim Solidário no 2º sábado) e o texto “Quer ser batizado(a)?”.
  (A descrição do Jardim Solidário nessa página foi informada pela igreja.)
- **Dízimos e Ofertas** (`dizimos-e-ofertas.html`) — os dois parágrafos depois do
  artigo 9, o que se diz sobre prestação de contas (inclusive “registrado na
  prestação de contas mensal”) e o horário da secretaria.
- **Contato** (`contato.html`) — horário da secretaria (seg–sex 9h–17h), as
  perguntas frequentes e o aviso “Oramos com fé, sem prometer resultados: a oração
  não substitui o cuidado médico e psicológico”.
- **Início** (`index.html`) — a descrição do Jardim Solidário (o que faz e como
  participar). Versículo do dia: a liderança revisar a lista de 366 dias
  (`tools/biblia/versiculos-do-dia.txt`) e a tradução.
- **Política de Privacidade e Termos de Uso** — são modelos; vale a revisão de
  quem cuida da parte jurídica (inclusive o item 6 dos Termos, “Fé, oração e
  testemunhos”).
- **Duração dos cultos** — o bloco `openingHoursSpecification` (topo do
  `index.html`, lido só pelo Google) considera 2 horas por culto. Ajuste se for diferente.

No código, esses trechos estão marcados com os comentários `✏️ EDITE` ou
`⚠️ EXEMPLO`. A mesma lista aparece na página 3 do PDF de prévia.

**Já são dados reais da igreja:** nome, logo, cores, CNPJ, endereço, WhatsApp,
redes sociais, horários dos cultos (domingos 10h e 18h; quartas e sextas 19h30),
chave PIX e QR code, os 8 depoimentos, a foto do altar, os vídeos (títulos, capas
e datas vêm do YouTube), as fotos dos pastores (fotos de perfil dos canais deles)
e a **Confissão de Fé** (visão teológica, missão, visão, valores e os 12 artigos).
Ainda assim, confira a tabela “Dados de registro” em `sobre.html` antes de publicar.

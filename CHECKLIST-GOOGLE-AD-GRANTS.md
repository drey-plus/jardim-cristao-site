# ✅ Site pronto para o Google Ad Grants — checklist da Igreja Evangélica Jardim Cristão

O Google Ad Grants dá **US$ 10.000/mês em anúncios do Google Ads, de graça**, para
igrejas e organizações sem fins lucrativos elegíveis. A avaliação rejeita sites
incompletos — este projeto já nasce com a maioria dos requisitos abaixo.

## O que ESTE SITE JÁ ATENDE

| Requisito do Ad Grants | Status no site |
|---|---|
| **Site próprio, de titularidade da organização** (sem ser rede social) | ✔ Estrutura de site próprio (basta conectar seu domínio) |
| **HTTPS** | ✔ Qualquer hospedagem moderna (Netlify/Cloudflare/Vercel ou hospedagem com Let's Encrypt) fornece; exige só publicar num domínio próprio |
| **Conteúdo original e substancial (≥ 5 páginas com ~300+ palavras)** | ✔ 6 páginas de conteúdo: Início, Sobre, Mensagens, Agenda, Dízimos e Ofertas, Contato + os 2 documentos legais |
| **Página “Sobre” com missão, visão e liderança** | ✔ `sobre.html` (Confissão de Fé oficial — visão teológica, missão, visão, valores e 12 artigos —, história, Pr. Diego e Pra. Carolina) |
| **Política de Privacidade** (obrigatória) | ✔ `privacidade.html`, em conformidade com a LGPD, linkada no rodapé de todas as páginas |
| **Termos de Uso / Condições** | ✔ `termos.html`, linkado no rodapé de todas as páginas |
| **Dados de contato completos (endereço físico + telefone)** | ✔ Rodapé + página `contato.html` (Rua José Maria Lisboa, 283, térreo · +55 11 94064-8697 · link do Maps) |
| **Forma clara, segura e funcionando de contribuir** (na igreja: **dízimos e ofertas**) | ✔ Página `dizimos-e-ofertas.html` com a chave PIX oficial, QR Code e botão “Copiar” (sem intermediário de terceiros) |
| **Nenhum anúncio AdSense/afiliado no site** | ✔ Zero anúncios de terceiros |
| **Sem conteúdo discriminatório / comercial** | ✔ Conteúdo exclusivamente religioso, educacional e de convite |
| **Navegação completa e sem links quebrados** | ✔ Todos os links internos existem; os externos apontam para as URLs oficiais que você forneceu |
| **Responsivo (celular) + acessibilidade** | ✔ Layout responsivo, HTML semântico, skip-link, foco visível, contraste alto, `alt`/`aria` |
| **Carregamento rápido** | ✔ Sem bibliotecas pesadas: CSS/JS próprios, letras e imagens guardadas no próprio site (nada é buscado em outros servidores ao abrir), imagens leves com `loading="lazy"` |
| **Idioma suportado (pt-BR) + moeda/país corretos** | ✔ Site 100% em português do Brasil |
| **Chamadas para ação claras** (visita, contato, dízimos e ofertas) | ✔ CTAs em todas as páginas |
| **SEO básico** (títulos, descriptions, dados estruturados) | ✔ `<meta>` em cada página + `schema.org/Church` (JSON-LD) na home com CNPJ, endereço e redes |

## O QUE AINDA DEPENDE DE VOCÊ (antes de se candidatar)

1. **Domínio próprio** (ex.: `jardimcristao.org.br` no Registro.br) + publicar o site com HTTPS.
2. **E-mail no domínio** (ex.: `contato@jardimcristao.org.br`) — o Google pede um e-mail de domínio organizacional para a conta Google for Nonprofits.
3. ~~Logo oficial~~ ✔ aplicada (arte enviada por vocês).
4. **Substituir os textos de EXEMPLO** marcados com `⚠️`/`✏️` no código:
   história da igreja e os dias dos encontros mensais da agenda —
   o revisor do Google **rejeita conteúdo que pareça fictício ou “em construção”**. (Os horários dos cultos, as mensagens em vídeo e a
   Confissão de Fé — missão, visão, valores e os 12 artigos — já são os reais.)
   A lista completa está no fim do `COMO-EDITAR.md`.
5. ~~Chave PIX oficial~~ ✔ publicada (CNPJ + QR Code). Faça um teste de transferência e confira se o QR leva à conta da igreja.
6. **Google for Nonprofits** — candidatar-se em `google.com/nonprofits` com:
   - CNPJ ativo da igreja (48.053.320/0001-36);
   - Estatuto social registrado em cartório (com cláusula de não-distribuição de lucros,
     caráter religioso/assistencial e destino do patrimônio em caso de dissolução);
   - Ata de eleição da diretoria atual.
   No Brasil, a verificação de status sem fins lucrativos pode levar de dias a algumas
   semanas. Igrejas são elegíveis (o programa exclui apenas governos, hospitais e escolas).
7. **Google Ad Grants** — dentro da conta aprovada, criar a conta Ad Grants (modelo
   “Igrejas e organizações religiosas” para o formulário) e vincular ao site publicado.
8. **Manter o site atualizado** — o Google suspende contas com site “abandonado”.
   Na Vercel as mensagens em vídeo se atualizam sozinhas (em outra hospedagem, rode
   `python3 tools/atualizar-videos.py` e publique de novo); revise os eventos pelo
   menos a cada trimestre (30–90 dias).

## Medição de tráfego e de cliques (feita)

O site agora envia visitas e cliques para o Google — basta colar os códigos em
`assets/site-data.js` → `analytics`. O diagnóstico, o mapa completo dos cliques, o passo a passo
de ativação e as regras que dependem disso estão em **[`ANALISE-CLICKS-GOOGLE.md`](ANALISE-CLICKS-GOOGLE.md)**.

## Regras mensais do Ad Grants (para não perder o benefício)

- Login na conta Ads **pelo menos 1×/mês** e ao menos **1 conversão registrada/mês**
  (ex.: clique no botão do WhatsApp ou em “Copiar chave PIX”).
- **CTR mínimo de 5%** nas campanhas; pausar palavras com desempenho baixo.
- CPC travado em **US$ 2** (padrão do programa), orçamento US$ 32,90/dia.
- **≥ 2 grupos de anúncios por campanha** e **≥ 2 anúncios por grupo** (com extensões
  *sitelink*).
- Palavras de **2+ termos**, relevantes à missão (ex.: “igreja em jardim paulista”,
  “culto de domingo são paulo”, “igreja próxima de mim” para busca local); nunca
  genéricas (“amor”, “fé” sozinhas) nem termos de outras marcas.
- **Sem** links de terceiros monetizados, pop-ups intrusivos ou conteúdo adulto/político.
- Verificar mensalmente o **Painel de conformidade** em `google.com/grants`.

## Cura, libertação e bênção: cuidado com promessas (site e anúncios)

A Confissão de Fé declara que a igreja crê em cura, libertação e na vida abundante
(artigos 7, 8 e 9). Isso é **declaração de fé** e pode estar no site. O que o Google Ads
não aceita é **prometer resultado**. A política “Deturpação: declarações não confiáveis”
vale para os anúncios **e para as páginas de destino** e não permite:

- “declarações incorretas ou que atraiam o usuário com falsas promessas de um resultado
  provável, quando ele é improvável (mesmo que possível)”;
- “declarações sem comprovação sobre curas para problemas de saúde incuráveis” — o exemplo
  dado é o de “curas milagrosas para problemas de saúde”;
- “promessas ilusórias de grande retorno financeiro com pouco esforço, risco ou investimento”.

Texto da política: <https://support.google.com/adspolicy/answer/15936857?hl=pt-BR>
(consultado em novembro de 2026; a versão em inglês é a que vale).

Como o site já está escrito, e como manter:

- Cura, libertação e bênção aparecem **com as palavras da própria Confissão** (“Cremos que…”,
  “segundo a Sua vontade e o Seu tempo”, “sem barganha ou engano”). Não há frases como
  “venha receber a sua cura”, “seja curado(a) de…” ou “oferte e receba em dobro”.
- **Pedido de oração e perguntas frequentes** (`contato.html`): o texto diz “oramos por quem
  nos procura” e traz o aviso **“Oramos com fé, sem prometer resultados: a oração não
  substitui o cuidado médico e psicológico”**, com o telefone 192 (SAMU). A pergunta sobre
  cura cita o artigo 8 e completa: “É uma declaração de fé, não uma promessa de resultado”.
  Mantenha esses avisos.
- **Dízimos e ofertas** (`dizimos-e-ofertas.html`): a página cita o artigo 9 (“sem barganha
  ou engano”) e diz que entregar os dízimos e as ofertas é “um ato de adoração a Deus e de
  obediência à Sua Palavra — nunca uma troca”. A frase “Não se compra bênção: a igreja não
  promete retorno financeiro…” foi retirada dessa página a pedido da igreja; a declaração
  de que a Igreja não promete retorno financeiro a quem contribui está no item 5 dos Termos
  de Uso. Ao escrever textos novos, não prometa retorno para quem contribui.
- **Termos de Uso** (`termos.html`, item 6 — “Fé, oração e testemunhos”): declara que o que
  o site diz sobre cura, libertação e bênção é declaração de fé, e não promessa nem garantia;
  que a oração não substitui o acompanhamento profissional; e que os depoimentos são relatos
  pessoais. Mantenha.
- **Versículo do dia** (página inicial; antes se chamava “Promessa do dia”): um versículo para
  cada dia do ano, no tema promessas e vitórias (`tools/biblia/versiculos-do-dia.txt` →
  `assets/versiculos-data.js`). A lista evita versículos que, soltos, soem como promessa de cura
  ou de ganho financeiro; versículo é declaração de fé, não promessa de resultado.
- **Lema “Um lugar de fé, cura e restauração”:** é o lema real da igreja e foi mantido. Ele
  não cita doença nem promete resultado e, pela nossa leitura da política, não se enquadra
  nos casos acima — mas quem decide é o Google. Se um anúncio for reprovado por causa dele,
  troque o título do primeiro destaque do `index.html` e o campo `tagline` do
  `assets/site-data.js`.
- **Títulos dos vídeos:** vêm sozinhos do YouTube, do jeito que foram publicados. Títulos como
  “Deus vai te abençoar” são títulos de pregação, não oferta do site; mas evite, nos vídeos,
  títulos que prometam cura de doença ou ganho financeiro — eles aparecem na página inicial.
  Com o site na Vercel, o título e a capa de um vídeo novo entram na página inicial em cerca
  de uma hora, sem passar por revisão: o cuidado tem de ser na hora de publicar no YouTube.
- **Nos anúncios:** convide para o culto, para a oração e para conhecer a igreja
  (“Culto de domingo no Jardim Paulista”, “Peça oração”). Não anuncie cura de doenças nem
  resultado financeiro.
- **Depoimentos:** os 8 que estão no site falam de paz, acolhimento e fé. Se um dia entrar
  um depoimento de cura ou de conquista financeira, a política pede um aviso visível de que
  não há garantia e de que os resultados variam.
- **Conferência automática:** `python3 tools/validate.py` avisa (`[PALAVRAS] …`) se aparecer
  no site uma frase de promessa das mais comuns (“receba a sua cura”, “cura garantida”,
  “em dobro”…). É uma ajuda, não substitui a leitura de quem publica.

## Dízimos e ofertas (a igreja não usa “doação”)

A igreja não é uma ONG: recebe **dízimos e ofertas**, que são adoração a Deus e fidelidade à
Sua Palavra (artigo 9 da Confissão de Fé). Por isso o site inteiro fala em “dízimos e
ofertas” — no menu, na página `dizimos-e-ofertas.html`, nos botões e nos Termos de Uso — e
**não usa** as palavras “doação”, “doações”, “donativos” nem o verbo “doar”.

- A única exceção é a frase da própria igreja para o Jardim Solidário,
  “A natureza de Deus é inclinada a doar!”, mantida como está no material da igreja.
- `python3 tools/validate.py` avisa (`[PALAVRAS] …`) se uma dessas palavras voltar a aparecer.
- **No formulário e nas regras do Google**, a palavra usada é “doação”. A política de sites do
  Ad Grants pede que “os links de doação” funcionem e levem “a uma página segura dedicada a
  isso”, e que as informações financeiras sejam apresentadas “de forma clara”. No site, essa
  página é a de **Dízimos e Ofertas** (chave PIX oficial, QR Code e botão “Copiar”), que
  também diz, em texto, em que os recursos são aplicados. O quadro com percentuais (“Para
  onde vão os recursos”) e a nota sobre recibos foram retirados a pedido da igreja; a
  política não pede percentuais. A mesma política pede o endereço físico e o CNPJ, que
  estão no rodapé e em `sobre.html`.

Texto da política de sites: <https://support.google.com/grants/answer/1657899?hl=pt-BR>
(consultado em novembro de 2026).

## Ideias de páginas-futuro (fortalecem o pedido e as campanhas)

- Página de **Ministérios**, quando houver os nomes e as descrições reais (a página de exemplo
  foi retirada a pedido da igreja);
- Página de **batismo/curso de membros** (conversão forte para campanhas de “envolvimento”);
- **Blog/devocional** quinzenal (renova o “conteúdo atualizado” automaticamente);
- Página **Ação social** detalhada com fotos (reforça o impacto público pedido pelo Google);
- Relatórios anuais de transparência (opcional, ótimo sinal de credibilidade).

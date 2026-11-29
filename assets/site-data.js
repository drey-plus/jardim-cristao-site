/* =========================================================
   ⛪ PAINEL DE EDIÇÃO — Igreja Evangélica Jardim Cristão
   =========================================================
   Este arquivo concentra os dados usados no CABEÇALHO e no
   RODAPÉ de todas as páginas, os horários dos cultos e o
   “versículo do dia”. Mude o texto entre as aspas e recarregue
   o site (F5).

   Dica: o que aparece “por extenso” dentro das páginas (textos
   e blocos) é HTML normal — edite direto no arquivo .html
   correspondente. Veja COMO-EDITAR.md.
   ========================================================= */

window.SITE_DATA = {

  /* ── Identidade da igreja ─────────────────────────────── */
  marca: {
    nome: "Igreja Evangélica Jardim Cristão",
    nomeBreve: "Jardim Cristão",
    razaoSocial: "Igreja Jardim Cristao",
    cidade: "Jardim Paulista · São Paulo",
    tagline: "Um lugar de fé, cura e restauração.",
    // texto do rodapé — vem da “Nossa Visão Teológica” (Confissão de Fé, em sobre.html)
    apresentacao:
      "Uma igreja cristã evangélica de identidade carismática, fundamentada nas " +
      "Escrituras Sagradas e guiada pelo Espírito Santo. Um lugar de fé, cura e restauração.",
    logo: "assets/logo-branco.png",        // logo oficial em versão clara (barra azul do topo e rodapé)
    logoColorido: "assets/logo.png",      // logo oficial colorido (para fundos claros)
    nomeLogo: "Igreja Evangélica Jardim Cristão",
    pix: "48.053.320/0001-36",            // ✏️ chave PIX (CNPJ) usada no botão “Copiar”
    fundacao: "22 de setembro de 2022",
    cnpj: "48.053.320/0001-36",
    situacao: "Cadastrada e ativa na Receita Federal"
  },

  /* ── Contato ──────────────────────────────────────────── */
  /* =========================================================
     GOOGLE (medição de audiência e de cliques)
     Enquanto estiver vazio, NADA do Google é carregado — a página não fala com
     eles. Veja o passo a passo em ANALISE-CLICKS-GOOGLE.md.
       ga4   = “ID de métricas” do Google Analytics 4  (ex.: G-ABC12DE3FG)
       ads   = “ID da conta” do Google Ads / Ad Grants  (ex.: AW-123456789)
       rotuloConversao = rótulo de uma conversão criada no Ads (opcional; sem ele,
                         as conversões são importadas do GA4)
     ========================================================= */
  analytics: {
    ga4: "",
    ads: "",
    rotuloConversao: ""
  },

  contato: {
    telefone: "+55 11 94064-8697",
    telefoneLink: "+5511940648697",
    whatsappUrl: "https://wa.me/5511940648697",
    email: "contato@jardimcristao.com.br", // aparece no rodapé (link “fale por e-mail”)
    horarioRodape: "Domingos, 10h e 18h · Quartas e sextas, 19h30",
    atendimento: "de segunda a sexta, das 9h às 17h", // ✏️ resumo dos horários (barra do topo e rodapé)
    endereco: {
      rua: "Rua José Maria Lisboa, 283 — Andar Térreo",
      bairro: "Jardim Paulista",
      cidadeUf: "São Paulo — SP",
      cep: "CEP 01423-001",
      mapsUrl: "https://maps.app.goo.gl/oxneXcweUiTopgmt9"
    }
  },

  /* ── Cultos da semana ─────────────────────────────────────
     ✏️ É daqui que o site calcula o “Próximo culto”.
     dia: 0 = domingo, 1 = segunda, 2 = terça, 3 = quarta, 4 = quinta, 5 = sexta, 6 = sábado
     hora: no formato "HH:MM" (horário de São Paulo)
     Mudou um horário? Mude aqui, em “horarioRodape” (logo acima) e nos textos
     das páginas (procure o horário antigo com Ctrl+F). O programa
     tools/validate.py avisa se a agenda das páginas ficar diferente desta lista. */
  cultos: [
    { dia: 0, hora: "10:00", nome: "Culto de Domingo" },
    { dia: 0, hora: "18:00", nome: "Culto de Domingo" },
    { dia: 3, hora: "19:30", nome: "Culto de Quarta" },
    { dia: 5, hora: "19:30", nome: "Culto de Sexta" }
  ],

  /* ── Bíblia do site ───────────────────────────────────────
     A página “Bíblia” mostra as traduções guardadas no site (assets/biblia/).
     Para mostrar TAMBÉM as traduções licenciadas (ARA, ARC, NVI, NTLH, NVT…),
     a igreja precisa de uma chave GRATUITA da Plataforma YouVersion: é o mesmo
     acervo do aplicativo da Bíblia, com a autorização de cada editora.

     Passo a passo (uns 15 minutos, sem custo nenhum):
       1. crie a conta da igreja em https://platform.youversion.com
          (pode entrar com a conta Google da igreja);
       2. registre o aplicativo — nome “Site Igreja Evangélica Jardim Cristão”,
          tipo “Web/Website”. A plataforma devolve uma “App Key”;
       3. na área de licenças do aplicativo, ACEITE a licença de cada tradução que
          a igreja quiser usar. As que ficarem sem aceite aparecem no site com o
          aviso “falta aceitar a licença”;
       4. copie a App Key e cole entre as aspas de `chave:` aqui embaixo;
       5. confira o que ficou liberado: `node tools/conferir-youversion.js`
          (ou, sem instalar nada, GitHub → Actions → “Conferir a chave do YouVersion”);
       6. envie as mudanças — a Vercel publica sozinha.

     Regras da plataforma (as que importam para a igreja):
       • uso NÃO COMERCIAL: o site precisa continuar gratuito, sem anúncio, sem
         assinatura e sem colocar a Bíblia atrás de pagamento;
       • o texto dessas traduções NÃO pode ser guardado no site nem no cache do
         aplicativo — por isso ele é pedido na hora, capítulo por capítulo;
       • o crédito da editora aparece abaixo do texto, como a plataforma pede;
       • a chave é do tipo “pública”, feita para uso no navegador (é o que a própria
         documentação recomenda para sites). Ela não dá acesso a nada além de ler
         a Bíblia nas traduções aceitas, e pode ser trocada ou revogada no painel
         a qualquer momento.

     ✏️ Sem chave (aspas vazias) nada quebra: a página abre com as duas
     traduções guardadas no site (NBV e BLT), que funcionam até sem internet.
     O Versículo do Dia não fica aqui: veja tools/biblia/versiculos-do-dia.txt. */
  youversion: {
    chave: ""
  },

  /* ── Redes sociais oficiais ───────────────────────────── */
  redes: [
    { nome: "Instagram da igreja", icone: "instagram", url: "https://www.instagram.com/igrejajardim_cristao/" },
    { nome: "YouTube — Pastor Diego Cotrim", icone: "youtube", url: "https://www.youtube.com/@PastorDiegoCotrim" },
    { nome: "YouTube — Pastora Carolina Cotrim", icone: "youtube", url: "https://www.youtube.com/@Pastoracarolinacotrim" },
    { nome: "Instagram — Pastor Diego Cotrim", icone: "instagram", url: "https://www.instagram.com/pastordiegocotrim/" },
    { nome: "Instagram — Pastora Carolina Cotrim", icone: "instagram", url: "https://www.instagram.com/carolinagcotrim/" },
    { nome: "TikTok — Pastor Diego Cotrim", icone: "tiktok", url: "https://www.tiktok.com/@pastordiegocotrim" }
  ],

  /* ── Vídeos que NÃO aparecem no site ──────────────────────
     O site mostra sozinho o que está no canal do YouTube. Se algum vídeo não
     deve aparecer aqui (mesmo continuando no canal), cole o código dele nesta
     lista — é o trecho depois de “watch?v=” no endereço do vídeo.
     Exemplo: em https://www.youtube.com/watch?v=p9HGINt8PLU o código é p9HGINt8PLU.
     Para o vídeo voltar a aparecer, apague a linha dele (e a explicação ao lado).
     Os códigos daqui valem para a cópia guardada e para a lista que chega do
     YouTube: o vídeo some dos cartões, do destaque e do player. */
  videosOcultos: [
    "p9HGINt8PLU",   /* 23/11/2026 — Jesus vai quebrar o que te mantém preso! */
    "glLl9hIftaM",   /* 16/11/2026 — Jesus vai mudar sua história! */
    "DHrxM0rIdvg",   /* 09/11/2026 — A presença que transforma destinos! */
    "nyL06x7Y1aU"    /* 02/11/2026 — Deus vai tirar da sua vida quem só quer te prejudicar! */
  ],

  /* ── Menu com ícones (topo) ───────────────────────────────
     ✏️ label = nome que aparece · href = página · icone = desenho
     (lista de desenhos disponíveis: veja “ICONS” em assets/app.js).
     Os itens com “atalho: true” levam a um trecho de uma página. */
  nav: [
    { label: "Sobre",       href: "sobre.html",       key: "sobre",       icone: "igreja" },
    { label: "Mensagens",   href: "sermoes.html",     key: "sermoes",     icone: "play" },
    { label: "Bíblia",      href: "biblia.html",      key: "biblia",      icone: "book" },
    { label: "Testemunhos", href: "testemunhos.html", key: "testemunhos", icone: "heart" },
    { label: "Agenda",      href: "eventos.html",     key: "eventos",     icone: "calendar" },
    { label: "Dízimos e Ofertas", href: "dizimos-e-ofertas.html", key: "dizimos-e-ofertas", icone: "oferta" },
    { label: "Contato",     href: "contato.html",     key: "contato",     icone: "chat" },
    { label: "Como chegar", href: "contato.html#endereco", key: "", icone: "pin",   atalho: true },
    { label: "Oração",      href: "contato.html#oracao",   key: "", icone: "hands", atalho: true }
  ]
};

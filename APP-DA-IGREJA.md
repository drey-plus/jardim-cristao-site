# 📱 O app da Igreja Jardim Cristão — o que dá para fazer (e o que a Apple e o Google recusam)

*Escrito em 28/11/2026, antes de publicar o site. Documento irmão do
`CHECKLIST-GOOGLE-AD-GRANTS.md`.*

---

## 1. A resposta curta

**"O site dentro de um app" reprova nas duas lojas.** Apple e Google recusam app que é só a
página da web embrulhada, porque não acrescenta nada a quem já tem o navegador:

- **Apple**, regra 4.2 (*Minimum Functionality*): o app precisa oferecer algo além de "um site
  reempacotado"; apps que são só um `WebView` são rejeitados com frequência.
- **Google Play**, política de *Spam e funcionalidade mínima*: vale o mesmo raciocínio — app que
  é apenas uma cópia do site pode ser removido.

Então há **três caminhos**, do mais barato ao mais completo. O caminho A já está pronto e é
grátis; os outros dois exigem conta de desenvolvedor e um pouco de trabalho técnico.

| | O que é | Custo | Prazo | Risco de reprovação |
|---|---|---|---|---|
| **A. PWA** (já pronto) | O site instalado na tela de início, com ícone próprio, abre em tela cheia e funciona offline nas páginas já visitadas | **R$ 0** | **hoje** | nenhum (não passa por loja) |
| **B. Android na Play Store** | App "casco" Android (TWA/Bubblewrap) que abre o site em tela cheia, com o ícone da igreja | **US$ 25** (uma vez) + D-U-N-S gratuito | 1–2 semanas | médio: a Play pode pedir mais "valor próprio" |
| **C. App nativo (iOS + Android)** | App de verdade, com recursos que o site não tem: notificações, Bíblia offline, áudio em segundo plano, agenda com lembrete | **US$ 25** + **US$ 99/ano** na Apple (ONG pode pedir isenção) | 4–8 semanas | baixo, se os recursos forem reais |

**Recomendação:** publicar o site (caminho A, que já funciona) e usar o app das lojas como
segundo passo — com **pelo menos dois recursos nativos** (o mais útil e mais barato é
*notificação de aviso*: culto especial, mudança de horário, pedido de oração).

---

## 2. O que já está pronto no repositório

| Item | Onde | Situação |
|---|---|---|
| Manifesto do app (nome, ícone, cor, tela cheia) | `manifest.webmanifest` | ✔ com `id`, orientação retrato e ícones 192/512 |
| Funciona offline (páginas já visitadas) | `sw.js` | ✔ service worker com cache por versão |
| Ícone 1024×1024 sem transparência (exigência da Apple) | `assets/icon-1024.png` | ✔ gerado a partir do ícone oficial |
| Ícone 512×512 (exigência da Play) | `assets/icon-512.png` | ✔ |
| Ícone do iPhone | `assets/apple-touch-icon.png` | ✔ |
| Tags do iPhone (`apple-mobile-web-app-*`) | `<head>` das 10 páginas | ✔ |
| Botão “Instalar no celular” + instruções | `index.html` (`#btn-instalar`) | ✔ |
| Política de Privacidade e Termos (as lojas pedem um endereço público) | `privacidade.html`, `termos.html` | ✔ |
| HTTPS | Vercel | ✔ (automático) |
| Medição de acessos e cliques | `assets/analytics.js` | ✔ (só com os códigos do Google) |

## 3. O que falta — e vale para os três caminhos

1. **Domínio próprio** (ex.: `jardimcristao.org.br`). As duas lojas pedem um site publicado no
   domínio da igreja; a Apple pede também **e-mail no domínio** (`contato@jardimcristao.org.br`).
2. **D-U-N-S Number** (Dun & Bradstreet) — gratuito, pedido em `dnb.com`, leva até 5 dias úteis.
   Necessário para conta **de organização** (a que mostra o nome da igreja, não o de uma pessoa).
   Sem ele, a conta fica no nome de uma pessoa física — e a loja exibe esse nome como “vendedor”.
3. **Documentos da igreja**: CNPJ ativo e estatuto (as lojas pedem para verificar a organização).
4. **Ficha do app** nas duas lojas: descrição curta e longa, 3 a 8 capturas de tela por tamanho,
   ícone, categoria, e-mail de suporte e endereço da Política de Privacidade.

## 4. Caminho A — PWA (grátis, hoje)

**Como a pessoa instala:**

- **iPhone:** abrir o site no **Safari** → botão **Compartilhar** → **Adicionar à Tela de Início**.
- **Android (Chrome):** abrir o site → menu ⋮ → **Instalar app** (ou o botão “Instalar no celular”
  da seção *Site no celular* da home).

O ícone aparece junto com os outros apps, abre em tela cheia (sem barra do navegador) e as
páginas já visitadas abrem sem internet. **É o que o site já faz.**

Limites honestos do PWA: não aparece na busca das lojas, no iPhone não recebe notificação
push (o iOS só permite push de PWA desde 16.4, e é limitado), e não há “página do app” para
divulgar.

## 5. Caminho B — Play Store com TWA (Android)

Um **Trusted Web Activity** é um app Android oficial do Google que abre o seu site em tela cheia,
sem barra de endereço, usando o próprio Chrome do aparelho. É a forma mais barata de ter o app na
Play Store sem reescrever nada.

```bash
# 1) na pasta do site, com o site já publicado no domínio:
npm install -g @bubblewrap/cli
bubblewrap init --manifest https://jardimcristao.org.br/manifest.webmanifest
bubblewrap build          # gera app-release-bundle.aab (é o arquivo que a Play pede)
```

Depois: **Play Console** → criar app → enviar o `.aab` → preencher ficha, classificação de
conteúdo, formulário *Data safety* (dizer que o app abre o site e usa Analytics) → teste fechado →
produção. Um detalhe técnico: o TWA exige o arquivo `/.well-known/assetlinks.json` no domínio
(o `bubblewrap` gera o conteúdo; é só publicar na raiz do site).

**Requisitos técnicos de 2026:** o `.aab` precisa **target API 36 (Android 16)**; contas
**pessoais** novas (criadas depois de 13/11/2023) exigem **teste fechado com 12 pessoas por 14
dias** antes de ir para produção — mais um motivo para a conta ser **de organização** (igreja).

## 6. Caminho C — app nativo (Apple + Google)

Aqui o app passa a ter razão de existir. Recursos que o site não tem e que a igreja usa todo dia:

1. **Notificação de aviso** (o mais valioso): “hoje tem culto”, “mudou o horário”, “culto de
   libertação na sexta”. Exige um painel simples (Firebase Cloud Messaging é gratuito).
2. **Bíblia offline com busca** — o site já tem 18 traduções em `assets/biblia/`; no app fica
   tudo no aparelho, sem internet.
3. **Mensagens em áudio em segundo plano** — ouvir a pregação com a tela apagada, com controle
   na tela de bloqueio (o site não faz isso).
4. **Agenda com lembrete** no calendário do próprio aparelho.
5. **Pedido de oração** e **“estou chegando”** com um toque.

Tecnicamente: **Capacitor** (o mesmo código do site vira app iOS e Android) ou React Native se a
igreja quiser algo mais elaborado. O build do iOS **exige um Mac** (ou um serviço de build na
nuvem, tipo Codemagic/GitHub Actions com runner macOS).

## 7. Custos reais (2026)

| Item | Valor | Observação |
|---|---|---|
| **Apple Developer Program** | **US$ 99/ano** | renovação anual; o app sai da loja se parar de pagar |
| Isenção da Apple para ONG | **US$ 0** | organizações sem fins lucrativos reconhecidas na região, **somente apps gratuitos**; pedido na inscrição (`developer.apple.com/support/fee-waiver/`) |
| **Google Play Console** | **US$ 25** (uma vez) | não há isenção geral para ONG |
| D-U-N-S Number | R$ 0 | necessário para conta de organização nas duas lojas |
| Domínio | ~R$ 40/ano | Registro.br |
| Build do iOS | R$ 0 com Mac próprio ou runner na nuvem | sem Mac, alugar runner macOS (~US$ 0,08/min) |

Fontes (consultadas em novembro de 2026): preços e isenção da Apple
<https://developer.apple.com/programs/whats-included/> e
<https://developer.apple.com/support/fee-waiver/>; taxas e teste de 12 pessoas na Play
<https://support.google.com/googleplay/android-developer/answer/6112435>.

## 8. Ordem recomendada (do jeito que dá certo)

1. **Publicar o site** no domínio próprio, com HTTPS. *(pré-requisito de tudo)*
2. **Divulgar o PWA** no site e no Instagram: “instale no seu celular” — funciona hoje, custo zero.
3. **Pedir o D-U-N-S** e abrir a conta **de organização** nas duas lojas (a Apple com pedido de
   isenção de ONG).
4. **Android primeiro** (caminho B): é barato e rápido; o app já nasce com o site inteiro.
5. **iOS depois**, junto com os recursos nativos (caminho C) — sem eles, a Apple reprova.
6. **Medir**: com o `analytics.js` ligado, comparar visitas do site × aberturas do app; se o app
   não acrescentar público, não vale pagar a renovação da Apple.

## 9. Armadilhas que já vi acontecer (e que este projeto evita)

- **“Vou só embrulhar o site”** → reprovação na Apple (4.2) e risco na Play.
- **Conta pessoal em vez de organização** → o nome da pessoa aparece como vendedor; se ela sair
  da igreja, o app fica com ela.
- **Esquecer a renovação da Apple** → o app sai da loja no dia do vencimento.
- **Capturas de tela de qualquer jeito** → a Apple exige capturas reais do app em uso, em tamanhos
  específicos.
- **Política de Privacidade sem endereço público** → reprovação nas duas lojas. A nossa já existe
  e fala do Instagram, do mapa e da medição.
- **App com conteúdo idêntico ao site e nenhuma novidade** → a Play classifica como “experiência
  mínima”; daí a importância dos recursos do item 6.

---

### Em uma frase

**Hoje a igreja já tem app** (o site instalado na tela de início, de graça). Para aparecer nas
lojas, o caminho sensato é: Play Store com o casco Android em 1–2 semanas (US$ 25) e App Store
depois, quando houver notificação e Bíblia offline para justificar o app — com a isenção de ONG
da Apple, o custo pode ser zero.

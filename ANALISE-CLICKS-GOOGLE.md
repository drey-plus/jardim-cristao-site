# 📊 Análise de cliques — como o Google Ad Grants passa a reconhecer o tráfego do site

*Feita em 28/11/2026, junto com a mudança que ligou a medição no site.
Documento companheiro do `CHECKLIST-GOOGLE-AD-GRANTS.md` (que cuida da candidatura).*

---

## 1. O diagnóstico, em uma frase

**Até hoje o site não mandava nada para o Google.** Não havia Google Analytics, nem tag do
Google Ads, nem nenhum script de terceiros. O `assets/app.js` já tinha o “aviso de conversão”
pronto (evento `generate_lead` no clique do formulário), mas ele só funciona **se** existir um
`gtag` na página — e não existia.

Resultado prático: se o Ad Grants fosse ligado hoje, **o Google não veria visita nenhuma** e,
pior, a conta ficaria sem a conversão mensal que o programa exige (mínimo de **1 conversão por
mês**). Isso é motivo de desativação.

## 2. Como o Ad Grants “enxerga” o site

| O que o Google precisa | Como o site entrega isso agora |
|---|---|
| **Tráfego no site inteiro** (visitas, páginas, origem, cidade, celular/desktop) | tag do **Google Analytics 4** em todas as 10 páginas → `page_view` automático |
| **Cliques que valem** (o que a igreja quer que a pessoa faça) | eventos próprios: WhatsApp, telefone, e-mail, mapa, copiar PIX, formulário de visita |
| **Pelo menos 1 conversão por mês** (regra do programa) | `generate_lead` (formulário) e `clique_whatsapp` são os “eventos principais”; qualquer um deles conta |
| **Rastreamento válido e sem inflar** | nada de “tempo na página” como conversão: só ações reais (mensagem, ligação, e-mail, mapa, PIX, visita) |

Fontes das regras (consultadas em novembro de 2026): política de gestão de conta
<https://support.google.com/grants/answer/6066028> e política de sites
<https://support.google.com/grants/answer/1657899>.

## 3. Mapa dos cliques do site (o que passa a ser contado)

| Onde a pessoa clica | Para onde vai | Evento enviado | Conta como conversão? |
|---|---|---|---|
| “Fale conosco”, botões de WhatsApp (topo, cartões, faixas, página de Dízimos, Contato) | conversa no WhatsApp da igreja | `clique_whatsapp` | **Sim** — é o contato real |
| Formulário “Planeje sua visita em 1 minuto” | WhatsApp com nome + culto | `generate_lead` | **Sim** — já existia no `app.js` |
| Telefone do rodapé e do Contato | discador do celular | `clique_telefone` | **Sim** |
| E-mail `contato@jardimcristao.com.br` (rodapé) | e-mail do visitante | `clique_email` | **Sim** |
| “Abrir no Google Maps” / “Ver no mapa” | mapa com o endereço | `clique_mapa` | **Sim** — intenção de visitar |
| “Copiar chave PIX” (Dízimos e Ofertas) | área de transferência | `copiar_pix` | **Sim** |
| Ícones e links de Instagram, YouTube, TikTok | perfil/canal | `clique_rede_social` | Não (é engajamento, não ação da igreja) |
| Botões “Abrir no canal”, vídeos do YouTube | YouTube | `clique_rede_social` | Não |
| Testemunhos em reels (player do Instagram) | vídeo dentro da página | — (o clique acontece dentro do Instagram) | Não |
| Navegação entre páginas | outra página do site | `page_view` (automático) | Não — visita de página não é conversão |

**Por que essa escolha:** o Ad Grants exige conversões “com significado”. Visita de página e
tempo no site não valem e, se virarem conversão, derrubam a conta por inflar número. Aqui cada
conversão é uma pessoa que pediu contato, olhou o endereço ou foi contribuir.

## 4. O que foi implementado (e onde mexer)

| Arquivo | O que faz |
|---|---|
| `assets/site-data.js` → bloco `analytics` | guarda `ga4` (G-…), `ads` (AW-…) e `rotuloConversao` (opcional). **Vazio = nada é carregado.** |
| `assets/analytics.js` (novo) | carrega o `gtag.js` uma vez, liga o GA4/Ads e escuta **um** clique no site inteiro, classificando o link (WhatsApp, tel, mailto, mapa, rede social, PIX) |
| `assets/app.js` | mantém o `generate_lead` do formulário (nada mudou) |
| `privacidade.html` | novo item sobre medição, cookies do Google e como recusar |
| todas as 10 páginas | `<script src="assets/analytics.js" defer>` antes do `</head>` |

Três cuidados embutidos:

1. **Sem código, silêncio total.** Enquanto `ga4` e `ads` estiverem vazios, nenhuma requisição
   sai do navegador — a página continua sem cookies de terceiros, como antes.
2. **“Não rastrear” é respeitado.** Se o navegador manda `DNT: 1`, o script não roda.
3. **IP anonimizado** no GA4 (`anonymize_ip`) e nenhum dado pessoal do formulário é enviado —
   o formulário abre o WhatsApp do próprio visitante, nada passa pelo site (ver Privacidade).

## 5. Como ativar (15 minutos, uma vez)

1. **Google Analytics** → `analytics.google.com` → **Admin** → **Create property** → nome
   “Igreja Jardim Cristão”, fuso `America/Sao_Paulo`, moeda BRL → **Web** → endereço do site.
2. Copie o **ID de métricas** (começa com `G-`).
3. **Google Ads** (dentro da conta do Ad Grants): o `AW-…` aparece em **Admin → Informações da
   conta**. Para conversões, o caminho mais simples em 2026 é **importar do GA4**:
   **Admin → Conversões → Resumo → Nova ação de conversão → Importar → Google Analytics 4 →
   escolher `generate_lead` e `clique_whatsapp`**.
4. Cole os códigos em `assets/site-data.js`:
   ```js
   analytics: { ga4: "G-XXXXXXXXXX", ads: "AW-XXXXXXXXX", rotuloConversao: "" }
   ```
5. Publique. Pronto: o GA4 começa a ver o site inteiro e o Ads recebe as conversões.

> **`rotuloConversao`** só é necessário se a igreja preferir criar a conversão **dentro do Ads**
> (em vez de importar do GA4). Nesse caso, cole o rótulo (ex.: `AbC-D_efGh`) e o site manda o
> evento `conversion` direto para `AW-…/rótulo`.

## 6. Como conferir que está funcionando

- **GA4 → Relatórios → Tempo real**: abra o site no celular e veja a visita aparecer; clique no
  botão de WhatsApp e o evento `clique_whatsapp` surge na lista.
- **GA4 → Admin → DebugView** (com a extensão *Google Analytics Debugger*).
- **Tag Assistant** (`tagassistant.google.com`): mostra a tag `gtag.js` e os eventos disparando.
- **Ads → Conversões**: depois de 24–48 h, a coluna “Conversões” começa a contar. Precisa haver
  **pelo menos 1 por mês** para a conta seguir ativa.

## 7. O que depende disso para o Ad Grants (e não pode relaxar)

| Regra do programa | O que fazer no dia a dia |
|---|---|
| **1 conversão válida por mês** | já coberta por WhatsApp/formulário; se um mês fechar zerado, o site está sem tráfego de anúncio — revise as campanhas |
| **CTR de 5% ao mês** | palavras-chave específicas + anúncios que repetem o que a pessoa buscou; pausar termos com muitas impressões e poucos cliques |
| **Smart Bidding baseado em conversão** | só é possível com conversões chegando — é o que esta medição garante |
| **Página de destino coerente** | os anúncios de “culto em São Paulo” devem cair em `eventos.html`/`contato.html`, não na home |
| **Sem conversão inflada** | nada de contar visita de página; o mapa de cliques acima é o conjunto fechado |

## 8. Privacidade e LGPD (nada de susto na revisão)

- O texto novo da **Política de Privacidade** diz o que é medido, que o Google usa cookies, para
  que serve (entender o uso do site e medir anúncios) e como recusar (bloqueando cookies ou
  ativando “Não rastrear”).
- Nenhum dado do formulário de visita passa pelo site: ele monta a mensagem e abre o WhatsApp
  **do visitante**.
- Se a igreja quiser um banner de consentimento de cookies (não é obrigatório para Analytics com
  IP anonimizado no Brasil, mas é boa prática), é o próximo passo natural — o `analytics.js` está
  pronto para receber essa trava.

## 9. Ordem sugerida de trabalho

1. Publicar o site no domínio próprio com HTTPS (pré-requisito de tudo).
2. Criar a propriedade GA4 **antes** de se candidatar (o revisor olha o site, não a conta).
3. Candidatar-se ao Google for Nonprofits → Ad Grants (ver `CHECKLIST-GOOGLE-AD-GRANTS.md`).
4. Ao criar as campanhas, importar as conversões do GA4 e começar em **Maximize clicks**; trocar
   para **Maximize conversions** quando houver 15–30 conversões em 30 dias.
5. Revisão mensal de 15 minutos: CTR, conversões, palavras pausadas, avisos de política.

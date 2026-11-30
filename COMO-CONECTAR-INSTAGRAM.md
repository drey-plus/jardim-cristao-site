# Conectar o Instagram à aba Mensagens

> **Estado em 29/11/2026: desligado a pedido da igreja.** A seção “Também no Instagram”
> saiu da aba Mensagens porque os cartões apareciam sem vídeo (a autorização da Meta
> ainda não foi feita). O programa `api/instagram.js` e os arquivos
> `assets/instagram.js` / `assets/instagram-data.js` continuam no repositório, prontos.
> **Para religar:** siga este guia até o passo 4 e depois devolva a seção na página
> (o bloco está no histórico do Git, no commit do PR #6) — são dois `<script>` e uma
> `<section>`.

> Objetivo: os vídeos que o Pr. Diego e a Pra. Carolina publicam no Instagram
> aparecerem sozinhos em **Mensagens → Também no Instagram**, do mais novo para o
> mais antigo — igual já acontece com o YouTube.

## Antes de começar: por que isso é diferente do YouTube

O YouTube publica uma lista pública de cada canal (`/feeds/videos.xml`) — o site lê
essa lista e pronto, sem chave e sem pedir nada a ninguém.

O Instagram **não tem** essa lista pública. Para ler os vídeos de um perfil, é
preciso uma autorização oficial da Meta (a dona do Instagram), chamada
**Business Discovery**. Ela só funciona com:

1. uma conta do Instagram **profissional** (Creator ou Business) que vai fazer a
   consulta — pode ser o perfil da própria igreja;
2. uma **Página do Facebook** ligada a essa conta;
3. um **aplicativo** criado no portal de desenvolvedores da Meta, com as
   permissões `instagram_basic` e `pages_read_engagement`;
4. um **código de acesso** (token) de longa duração, colado na Vercel.

Os perfis consultados (`@pastordiegocotrim` e `@carolinagcotrim`) só precisam estar
**públicos** e ser profissionais — não é preciso a senha de ninguém.

Enquanto isso não estiver feito, **nada quebra**: a seção mostra a lista de reserva
(`assets/instagram-data.js`) e um cartão “Ver os vídeos no Instagram”.

---

## Passo 1 — A conta que vai consultar

1. Entre no Instagram com o perfil da **igreja** (recomendado: `@jardimcristao`,
   se existir; senão, use o perfil de um dos pastores).
2. **Configurações → Tipo de conta e ferramentas → Mudar tipo de conta →
   Profissional → Criador** (ou Empresa).
3. Em **Configurações → Central de contas**, confirme que esse perfil está ligado a
   uma **Página do Facebook**. Se não estiver, crie a página “Igreja Evangélica
   Jardim Cristão” e ligue as duas.

## Passo 2 — O aplicativo na Meta

1. Abra <https://developers.facebook.com/apps> e clique em **Create app**.
2. Nome: `Site Jardim Cristão`. Em “caso de uso”, escolha **Other → Business**.
3. No painel do app, em **Add products**, adicione **Instagram** (o produto “Instagram
   Graph API” / “API setup with Facebook login”).
4. Anote o **App ID** e o **App Secret** (não mande o secret para ninguém).

## Passo 3 — O código de acesso (token)

1. Abra o **Graph API Explorer**: <https://developers.facebook.com/tools/explorer>.
2. Em cima à direita, selecione o app `Site Jardim Cristão`.
3. Em **Permissions**, marque: `instagram_basic`, `pages_show_list`,
   `pages_read_engagement` e `business_management`.
4. Clique em **Generate Access Token** e autorize com o perfil da igreja.
5. No campo de endereço, peça primeiro o código da conta do Instagram:

```
me/accounts?fields=name,instagram_business_account
```

A resposta traz algo assim — o número é o **INSTAGRAM_USER_ID**:

```json
{ "data": [ { "name": "Igreja Jardim Cristão", "instagram_business_account": { "id": "17841400000000000" } } ] }
```

6. Teste se a leitura dos perfis funciona (troque o número pelo seu):

```
17841400000000000?fields=business_discovery.username(pastordiegocotrim){media.limit(6){shortcode,caption,timestamp,media_type,media_product_type,thumbnail_url}}
```

Se vierem os posts, está tudo certo. Se vier erro de permissão, confira se a conta é
profissional e se o perfil consultado é público.

7. **Transforme em token de longa duração** (o do Explorer vence em 1 hora). Cole no
   navegador, trocando `SEU_TOKEN`, `SEU_APP_ID` e `SEU_APP_SECRET`:

```
https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token&client_id=SEU_APP_ID&client_secret=SEU_APP_SECRET&fb_exchange_token=SEU_TOKEN
```

O `access_token` da resposta vale **cerca de 60 dias**.

## Passo 4 — Colar na Vercel

1. Vercel → projeto **site jardim-cristao** → **Settings → Environment Variables**.
2. Crie duas variáveis (marque **Production**, **Preview** e **Development**):

| Nome | Valor |
|---|---|
| `INSTAGRAM_TOKEN` | o token longo do passo 3.7 |
| `INSTAGRAM_USER_ID` | o número `1784…` do passo 3.5 |

3. **Deployments → ⋯ do último deploy → Redeploy** (as variáveis só valem no deploy
   seguinte).
4. Confira em <https://jardimcristao.com.br/api/instagram> — deve aparecer o JSON com
   `pastor.reels` e `pastora.reels` preenchidos.

## Passo 5 — Renovar a cada ~60 dias

O token vence. Para não esquecer:

1. Coloque um lembrete no calendário para **55 dias** depois de gerar.
2. No dia, repita o passo 3 (o mesmo endereço do Graph API Explorer) e troque o valor
   de `INSTAGRAM_TOKEN` na Vercel → **Redeploy**.

**Sinal de que venceu:** a página Mensagens volta a mostrar a lista de reserva, e
`/api/instagram` responde com o aviso “Error validating access token”.

---

## Ajustes que dá para fazer sem programar

| O que | Onde |
|---|---|
| Quantos vídeos de cada perfil (padrão 6 no site, 8 no programa) | `data-n` em `sermoes.html` e `QUANTOS` em `api/instagram.js` |
| Nomes/perfis consultados | `CONTAS` em `api/instagram.js` |
| Fixar um vídeo à mão (ou mostrar enquanto a API não responde) | `assets/instagram-data.js` |
| Esconder um vídeo que não deve aparecer | apague a linha em `assets/instagram-data.js` (a automação não remove sozinha) |

## Se a Meta pedir revisão do app

Com o app em modo de desenvolvimento e as contas dos administradores autorizadas,
a leitura funciona para quem tem papel no app. Para publicar para o público em geral,
a Meta pode exigir a revisão de `instagram_basic`. Se isso acontecer, o caminho mais
rápido é manter o site com a lista de reserva e colar lá os vídeos novos — e a
aprovação costuma sair em alguns dias.

# Segurança deste repositório

Este repositório é **privado**: só a igreja e quem ela autoriza altera o site. Ele não guarda senha
nenhuma — as chaves ficam fora dele, nos painéis dos serviços.

## O que **nunca** pode entrar num commit

| Item | Onde fica de verdade |
|---|---|
| Senha do Registro.br / Cloudflare / Zoho / Vercel | nos painéis, com verificação em dois fatores |
| Ids de Analytics e Ads (`G-…`, `AW-…`) | são públicos por natureza, mas ficam só em `assets/site-data.js` |
| Chave do YouVersion (`YVP_APP_KEY`) | Vercel → Settings → Environment Variables e segredo do GitHub |
| ID de playlist de testemunhos | Vercel → Environment Variables (`TESTEMUNHOS_PLAYLIST`) |
| Exportação de zona DNS (tem MX e DKIM) | painel da Cloudflare — o `.gitignore` já bloqueia `*-zona*.txt` e `dns-*.txt` |
| Arquivo `.env`, token, `.pem`, `.p12` | em lugar nenhum do repositório |

## Se algo sensível entrar por engano

1. **troque a chave no painel do serviço** (é o que resolve de fato — apagar o commit não resolve);
2. avise quem mantém o repositório para limpar o arquivo e o histórico;
3. se foi uma chave de e-mail (Zoho), confira também o SPF/DKIM na Cloudflare.

## Duas travas que já existem

- **`vercel.json`** envia cabeçalhos de segurança (sem MIME sniffing, `Referrer-Policy`,
  `Permissions-Policy` sem câmera/microfone/geolocalização, HSTS);
- **`tools/conferir-vercel.js`** mostra exatamente o que vai para o ar — nada de pasta interna
  escapando para o site publicado.

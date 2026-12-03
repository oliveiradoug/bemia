# BEM.IA — criador de vídeos

A BEM.IA prepara roteiros e cenas em português para vídeos solidários, motivacionais, religiosos e comerciais. O fluxo também pode gerar imagens para cada cena, narração local, legendas sincronizadas e um vídeo MP4 vertical. Vários projetos e seus arquivos ficam salvos no navegador; em “Meus projetos”, é possível reabrir, renomear, apagar, baixar backups e importar cópias de segurança. O MP4 pode ser baixado ou enviado ao Google Drive.

## Como executar localmente

1. Instale Node.js 20 ou superior.
2. Na pasta do projeto, execute `npm install`.
3. Copie `.env.example` para `.env` e preencha somente as integrações que pretende usar.
4. Execute `npm start` e abra `http://localhost:3000`.

O primeiro `npm start` baixa os recursos do mecanismo de narração. É necessária conexão à internet nessa etapa.

## Configurações

- `GEMINI_API_KEY` é necessária para gerar roteiros. A chave é lida somente pelo servidor.
- `GEMINI_MODEL` é opcional; o padrão definido em `server.js` é `gemini-3.5-flash-lite`.
- `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` são necessários para gerar imagens das cenas.
- `GOOGLE_CLIENT_ID` é necessário para autorizar o envio de MP4 ao Google Drive.
- `PORT` é opcional e usa `3000` localmente.

Não publique nem compartilhe o arquivo `.env`. No Render, configure os valores como variáveis de ambiente do serviço.

## Estrutura

- `server.js` inicia o Express, serve `public/` e protege as chamadas de IA no servidor.
- `public/index.html` é a interface servida pela aplicação e contém o fluxo de produção, edição e exportação.
- `public/tts-worker.js` e `scripts/fetch-tts-assets.js` preparam a narração local no navegador.
- `index.html` na raiz é uma versão inicial antiga; o Express serve `public/index.html`.

## Etapas do fluxo

1. Escolher a modalidade, informar tema e orientações e gerar os roteiros.
2. Editar títulos, roteiro e campos de cada cena; mover, duplicar ou excluir cenas; as alterações são salvas automaticamente no navegador e as imagens acompanham a cena. Mudanças na sequência exigem gerar novamente a narração. Gerar imagens individuais ou em lote.
3. Escolher a voz de cada vídeo, gerar e ouvir a narração, que é sincronizada às cenas e às legendas. A voz escolhida fica salva no projeto.
4. Montar o vídeo vertical MP4 com o texto de destaque de cada cena, legendas sincronizadas, trilha instrumental CC0 ou áudio próprio. A trilha personalizada fica salva no projeto e no backup; é possível voltar à seleção automática.
5. Baixar o MP4 ou, após configurar o Google OAuth, salvá-lo no Drive.

A geração de imagens pode consumir a cota da conta Cloudflare. A montagem do MP4 ocorre no navegador e baixa os componentes FFmpeg quando necessário.


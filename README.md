# BEM.IA — primeira integração com IA

## O que esta etapa entrega
- Mantém os campos centrais da página: tema e quantidade.
- Adiciona orientações opcionais.
- O botão envia os dados ao servidor.
- O servidor solicita roteiros à API de IA e devolve roteiro + prompt por vídeo.
- A chave fica no servidor, em `.env`, e não no HTML.

## Como executar
1. Instale Node.js 20 ou superior.
2. No terminal, entre na pasta deste projeto e execute `npm install`.
3. Copie `.env.example` para `.env` e coloque sua chave de API em `OPENAI_API_KEY`.
4. Execute `npm start`.
5. Abra `http://localhost:3000`.

## Estrutura
- `public/index.html`: página da aplicação.
- `server.js`: endpoint protegido que conversa com a API.
- `.env.example`: modelo de configuração (não contém chave).

## Importante
Esta entrega é o código da integração, não uma aplicação publicada na internet.
A chave de API é fornecida pelo proprietário e pode gerar custos de uso. Não compartilhe o arquivo `.env`.
A etapa ainda não cria MP4, não controla o CapCut e não publica no Buffer/TikTok.

Modelo padrão configurado: `gpt-6.2-sol`, conforme o catálogo atual da API OpenAI.

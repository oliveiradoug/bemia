import express from "express";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
const apiKey = process.env.GEMINI_API_KEY;
const client = apiKey ? new GoogleGenAI({ apiKey }) : null;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json({ limit: "50kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/config", (req, res) => {
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || "" });
});

// Disponibiliza o worker ESM do FFmpeg na mesma origem da BEM.IA.
// Isso evita que o navegador bloqueie a criação de um Worker vindo do CDN.
app.get("/ffmpeg-assets/:arquivo", async (req, res) => {
  const arquivosPermitidos = new Set(["worker.js", "const.js", "errors.js"]);
  const arquivo = req.params.arquivo;
  if (!arquivosPermitidos.has(arquivo)) {
    return res.status(404).send("Arquivo não encontrado.");
  }
  try {
    const origem = "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/";
    const resposta = await fetch(origem + arquivo);
    if (!resposta.ok) {
      return res.status(502).send("Não foi possível obter o componente do FFmpeg.");
    }
    res.set("Content-Type", "text/javascript; charset=utf-8");
    res.set("Cache-Control", "public, max-age=86400");
    res.send(await resposta.text());
  } catch (erro) {
    console.error("Erro ao carregar componente FFmpeg:", erro);
    res.status(502).send("Falha ao carregar o componente do FFmpeg.");
  }
});


const MUSICAS_CC0 = {
  solidario: [{ arquivo: "afterglow-vast.mp3", titulo: "Afterglow Vast" }, { arquivo: "quiet-room.mp3", titulo: "Quiet Room" }],
  motivacional: [{ arquivo: "horizon-monolith.mp3", titulo: "Horizon Monolith" }, { arquivo: "evergreen-open-road.mp3", titulo: "Evergreen (Open Road)" }],
  religioso: [{ arquivo: "quiet-room.mp3", titulo: "Quiet Room" }, { arquivo: "afterglow-vast.mp3", titulo: "Afterglow Vast" }],
  comercial: [{ arquivo: "overdrive-signal-lost.mp3", titulo: "Overdrive Signal Lost" }, { arquivo: "evergreen-open-road.mp3", titulo: "Evergreen (Open Road)" }]
};
const cacheMusicas = new Map();
app.get("/api/trilha/:modo", async (req, res) => {
  try {
    const opcoes = MUSICAS_CC0[req.params.modo];
    if (!opcoes) return res.status(400).json({ error: "Modalidade de trilha inválida." });
    const faixa = opcoes[Math.floor(Math.random() * opcoes.length)];
    let audio = cacheMusicas.get(faixa.arquivo);
    if (!audio) {
      const url = "https://raw.githubusercontent.com/farmmer938-lgtm/aeris-cc0-music/main/tracks/" + faixa.arquivo;
      const resposta = await fetch(url);
      if (!resposta.ok) throw new Error("A biblioteca gratuita de música está temporariamente indisponível.");
      const bytes = Buffer.from(await resposta.arrayBuffer());
      if (bytes.length < 10000 || bytes.length > 15 * 1024 * 1024) throw new Error("O arquivo de música recebido não passou na verificação de tamanho.");
      audio = bytes;
      cacheMusicas.set(faixa.arquivo, audio);
    }
    res.set({ "Content-Type": "audio/mpeg", "Content-Length": String(audio.length), "Cache-Control": "public, max-age=86400", "X-Track-Name": encodeURIComponent(faixa.titulo), "X-Music-License": "CC0-1.0" });
    res.send(audio);
  } catch (erro) {
    console.error("Erro ao obter trilha instrumental:", erro);
    res.status(502).json({ error: "Não foi possível obter a trilha instrumental gratuita. Tente novamente ou selecione um arquivo de áudio próprio." });
  }
});

const MODOS = {
  solidario: {
    nome: "solidário",
    instrucao: "Crie conteúdo sobre solidariedade, campanhas responsáveis, famílias vulneráveis, inclusão, autismo e TDAH. Use linguagem acolhedora, digna e não sensacionalista. Nunca invente uma história real, pessoa, instituição, estatística ou campanha. Se a situação for fictícia, identifique claramente como dramatização. Não invente chave Pix, contato ou pedido de doação."
  },
  motivacional: {
    nome: "motivacional",
    instrucao: "Crie conteúdo motivacional humano e original sobre superação, coragem, autoestima, disciplina, esperança e reflexão. Evite frases feitas, promessas milagrosas e culpabilizar quem enfrenta dificuldades. Use linguagem simples, emocional e natural."
  },
  religioso: {
    nome: "religioso",
    instrucao: "Crie conteúdo cristão sobre Deus, fé, oração, passagens bíblicas, reflexão e louvor. Trate a fé com respeito, use português brasileiro natural e não atribua à Bíblia citações que não sejam verificáveis. Quando mencionar uma passagem, informe a referência bíblica correta se tiver segurança."
  },
  comercial: {
    nome: "comercial",
    instrucao: "Crie anúncios curtos e persuasivos para pequenos negócios. Nesta primeira etapa, priorize lanchonetes e restaurantes: comida, combos, delivery e atendimento. Não invente preços, descontos, endereço, telefone, ingredientes, disponibilidade ou condições. Se esses dados não forem fornecidos, use chamadas genéricas e deixe claro o que o comerciante precisa completar. Termine com uma chamada para ação."
  }
};

// ==========================================
// ROTA 1 - GERAR ROTEIROS
// ==========================================

app.post("/api/roteiros", async (req, res) => {
  try {
    if (!client) {
      return res.status(503).json({
        error: "Servidor sem GEMINI_API_KEY. Configure a chave no Render e reinicie."
      });
    }

    const { tema, quantidade, orientacao = "", modo = "solidario" } = req.body || {};
    const configuracao = MODOS[modo];

    if (
      typeof tema !== "string" ||
      !tema.trim() ||
      !Number.isInteger(quantidade) ||
      quantidade < 1 ||
      quantidade > 10 ||
      !configuracao ||
      typeof orientacao !== "string"
    ) {
      return res.status(400).json({
        error: "Dados inválidos. Confira o tema, o modo e a quantidade entre 1 e 10."
      });
    }

    const response = await client.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `Modalidade: ${configuracao.nome}
Tema: ${tema.trim()}
Quantidade: ${quantidade}
Orientações adicionais: ${orientacao.trim() || "Nenhuma"}

Retorne somente JSON válido neste formato:
{
  "videos": [
    {
      "titulo": "Título do vídeo",
      "roteiro": "Resumo e sequência completa da história ou anúncio",
      "cenas": [
        {
          "numero": 1,
          "duracao_segundos": 10,
          "narracao": "Texto exato da narração",
          "visual": "Descrição detalhada da imagem ou vídeo da cena",
          "texto_na_tela": "Frase que aparecerá na tela",
          "audio": "Música ou efeito sonoro sugerido"
        }
      ],
      "musica": "Sugestão de trilha sonora",
      "edicao": "Orientações para montagem do vídeo",
      "prompt": "Descrição geral da produção em formato vertical 9:16"
    }
  ]
}

Gere exatamente ${quantidade} vídeos diferentes.
Para vídeos solidários, motivacionais e religiosos, crie de 7 a 9 cenas, com duração total entre 70 e 90 segundos. Distribua a duração de forma coerente, normalmente entre 8 e 12 segundos por cena, e confira se a soma fica entre 70 e 90 segundos. Para vídeos comerciais, crie de 4 a 6 cenas, com duração total entre 30 e 45 segundos, a menos que o usuário peça explicitamente um vídeo mais longo.
Adapte o vocabulário, a narrativa, as imagens, a música e a chamada final à modalidade escolhida.`,
      config: {
        systemInstruction: `Você é roteirista e produtor audiovisual da BEM.IA, uma ferramenta brasileira de criação de vídeos.

MODALIDADE E DIRETRIZES:
${configuracao.instrucao}

REGRAS GERAIS:
- Escreva sempre em português brasileiro, com linguagem humana, clara e natural.
- Crie um gancho inicial que desperte interesse sem enganar o público.
- Organize cenas numeradas, com narração simples e específica. Nos vídeos solidários, motivacionais e religiosos, desenvolva uma narrativa completa para sustentar de 70 a 90 segundos sem enrolação; nos comerciais, priorize clareza e objetividade.
- Descreva imagens concretas e adequadas para cada cena.
- Use textos curtos na tela e sugestões de áudio.
- Inclua orientações práticas de edição para vídeo vertical 9:16.
- Evite sensacionalismo, informações inventadas e afirmações enganosas.
- Retorne somente JSON válido, sem explicações fora do JSON.`,
        responseMimeType: "application/json"
      }
    });

    let raw = response.text || "";
    raw = raw.replace(/^```json\s*/i, "").replace(/\s*```$/, "");
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.videos) || parsed.videos.length !== quantidade) {
      throw new Error("A IA não retornou a quantidade solicitada.");
    }

    res.json(parsed);
  } catch (err) {
    console.error("Erro em /api/roteiros:", err);
    res.status(500).json({
      error: "Falha ao gerar os roteiros. Verifique a configuração e tente novamente."
    });
  }
});

// ==========================================
// ROTA 2 - GERAR IMAGEM DE UMA CENA
// ==========================================

app.post("/api/imagem", async (req, res) => {
  try {
    const cloudflareToken = process.env.CLOUDFLARE_API_TOKEN;
    const cloudflareAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;

    if (!cloudflareToken || !cloudflareAccountId) {
      return res.status(503).json({
        error: "Falta configurar CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID nas variáveis do Render."
      });
    }

    const { visual, modo = "solidario" } = req.body || {};
    const configuracao = MODOS[modo];

    if (typeof visual !== "string" || !visual.trim() || !configuracao) {
      return res.status(400).json({
        error: "Descrição visual ou modalidade inválida."
      });
    }

    const prompt = `Create a high-quality cinematic photorealistic vertical portrait image, 9:16 composition, for a Brazilian social video in the ${configuracao.nome} category.

Scene: ${visual.trim()}

Requirements: natural cinematic lighting, clear subject, carefully composed portrait framing for a vertical phone video. Show people with dignity and respect. No text, captions, logos, watermarks, signs with readable words, prices or invented brand details.`;

    const resposta = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${cloudflareAccountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${cloudflareToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ prompt: prompt.slice(0, 2048), steps: 4 })
      }
    );

    const dados = await resposta.json();

    if (!resposta.ok || !dados.success || !dados.result?.image) {
      const detalhe = (dados.errors || [])
        .map(item => item.message || item.code || "Erro desconhecido")
        .join("; ");
      console.error("Erro Cloudflare Workers AI:", resposta.status, detalhe || dados);
      return res.status(resposta.status === 429 ? 429 : 502).json({
        error: detalhe
          ? `A Cloudflare não conseguiu gerar a imagem: ${detalhe}`
          : "A Cloudflare não conseguiu gerar a imagem. Confira o token, a conta e a disponibilidade do serviço."
      });
    }

    res.json({
      imagem: `data:image/jpeg;base64,${dados.result.image}`
    });
  } catch (err) {
    console.error("Erro em /api/imagem:", err);
    res.status(500).json({
      error: "Falha ao comunicar com a Cloudflare Workers AI. Confira as configurações do servidor."
    });
  }
});

// ==========================================
// INICIAR SERVIDOR
// ==========================================

app.listen(port, () => {
  console.log(`BEM.IA disponível na porta ${port}`);
});

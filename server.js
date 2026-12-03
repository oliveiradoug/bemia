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
          "duracao_segundos": 5,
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
Cada vídeo deve ter de 4 a 6 cenas, com duração total aproximada de 30 a 45 segundos.
Adapte o vocabulário, a narrativa, as imagens, a música e a chamada final à modalidade escolhida.`,
      config: {
        systemInstruction: `Você é roteirista e produtor audiovisual da BEM.IA, uma ferramenta brasileira de criação de vídeos.

MODALIDADE E DIRETRIZES:
${configuracao.instrucao}

REGRAS GERAIS:
- Escreva sempre em português brasileiro, com linguagem humana, clara e natural.
- Crie um gancho inicial que desperte interesse sem enganar o público.
- Organize cenas numeradas, com narração simples e específica.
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
    if (!client) {
      return res.status(503).json({
        error: "Servidor sem GEMINI_API_KEY. Configure a chave no Render."
      });
    }

    const { visual, modo = "solidario" } = req.body || {};
    const configuracao = MODOS[modo];

    if (typeof visual !== "string" || !visual.trim() || !configuracao) {
      return res.status(400).json({
        error: "Descrição visual ou modalidade inválida."
      });
    }

    const resultado = await client.interactions.create({
      model: process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
      input: `Crie uma imagem cinematográfica para um vídeo da BEM.IA na modalidade ${configuracao.nome}.

Descrição da cena: ${visual.trim()}

Requisitos:
- Formato vertical 9:16.
- Aparência fotográfica realista e composição adequada para TikTok, Shorts e Reels.
- Iluminação natural e cinematográfica.
- Não inserir palavras, legendas, logotipos ou marcas d'água.
- Retratar pessoas com dignidade e respeito.
- Não criar marcas, preços ou informações comerciais legíveis.`,
      response_format: {
        type: "image",
        aspect_ratio: "9:16"
      }
    });

    const imagem = resultado.output_image;
    if (!imagem || !imagem.data) {
      throw new Error("O Google não retornou uma imagem.");
    }

    res.json({
      imagem: `data:${imagem.mime_type || "image/png"};base64,${imagem.data}`
    });
  } catch (err) {
    console.error("Erro em /api/imagem:", err);
    res.status(500).json({
      error: "Não foi possível gerar a imagem. Verifique a configuração da API."
    });
  }
});

// ==========================================
// INICIAR SERVIDOR
// ==========================================

app.listen(port, () => {
  console.log(`BEM.IA disponível na porta ${port}`);
});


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

app.post("/api/roteiros", async (req, res) => {
  try {
    if (!client) {
      return res.status(503).json({
        error: "Servidor sem GEMINI_API_KEY. Configure a chave no Render e reinicie."
      });
    }

    const { tema, quantidade, orientacao = "" } = req.body || {};

    if (
      typeof tema !== "string" ||
      !tema.trim() ||
      !Number.isInteger(quantidade) ||
      quantidade < 1 ||
      quantidade > 10
    ) {
      return res.status(400).json({
        error: "Tema inválido ou quantidade fora do intervalo de 1 a 10."
      });
    }

    const response = await client.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: `Tema: ${tema.trim()}
Quantidade: ${quantidade}
Orientações adicionais: ${orientacao}

Retorne somente JSON válido neste formato:
{
  "videos": [
    {
      "titulo": "Título do vídeo",
      "roteiro": "Resumo e sequência completa da história",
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
      "edicao": "Orientações para montagem no CapCut",
      "prompt": "Descrição geral da produção em formato vertical 9:16"
    }
  ]
}

Gere exatamente ${quantidade} vídeos diferentes.
Cada vídeo deve ter de 4 a 6 cenas, com duração total aproximada de 30 a 45 segundos.`,
      config: {
        systemInstruction: `Você é roteirista e produtor audiovisual da BEM.IA, projeto brasileiro de solidariedade.

Crie conteúdo em português brasileiro, humano, respeitoso e não sensacionalista.

Não invente histórias reais, nomes, estatísticas, campanhas ou pedidos de doação verificáveis.
Se usar uma situação fictícia, deixe claro que é uma dramatização.

Cada vídeo precisa ter:
- Gancho inicial que desperte interesse.
- Cenas organizadas e numeradas.
- Narração simples e natural.
- Descrição visual específica para cada cena.
- Textos curtos na tela.
- Sugestões de áudio.
- Orientações de edição para CapCut.
- Chamada final ética.

Os vídeos devem ser pensados para TikTok, Shorts e Reels, em formato vertical 9:16.

Retorne somente JSON válido, sem explicações fora do JSON.`,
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

app.listen(port, () => {
  console.log(`BEM.IA disponível na porta ${port}`);
});

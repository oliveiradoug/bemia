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
    if (!client) return res.status(503).json({
      error: "Servidor sem OPENAI_API_KEY. Configure a chave no arquivo .env e reinicie."
    });
    const { tema, quantidade, orientacao = "" } = req.body || {};
    if (typeof tema !== "string" || !tema.trim() ||
        !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 10) {
      return res.status(400).json({ error: "Tema inválido ou quantidade fora do intervalo de 1 a 10." });
    }


const response = await client.models.generateContent({
  model: process.env.GEMINI_MODEL || "gemini-3-flash-preview",
  contents: `Tema: ${tema.trim()}
Quantidade: ${quantidade}
Orientações adicionais: ${orientacao}
Retorne somente JSON válido no formato:
{"videos":[{"titulo":"...","roteiro":"...","prompt":"..."}]}
Gere exatamente ${quantidade} vídeos diferentes.`,
  config: {
    systemInstruction: `Você é roteirista da BEM.IA, projeto brasileiro de solidariedade.
Crie conteúdo em português brasileiro, humano, respeitoso e não sensacionalista.
Não invente histórias reais, nomes, estatísticas, campanhas ou pedidos de doação verificáveis.
Se usar uma situação fictícia, deixe claro que é uma dramatização.
Cada vídeo deve ter abordagem distinta, gancho inicial, narração simples, sugestões de cenas,
texto curto na tela e chamada final ética. Os prompts devem ser úteis para produção vertical 9:16.`,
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
    res.status(500).json({ error: "Falha ao gerar os roteiros. Verifique a configuração e tente novamente." });
  }
});

app.listen(port, () => console.log(`BEM.IA disponível em http://localhost:${port}`));

const express = require("express");
const cors = require("cors");
const fetch = require("node-fetch");

const app = express();
app.use(cors());
app.use(express.json());

// Nettoyage strict des variables d'environnement
const TOKEN = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
const ACCOUNT_ID = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();

// Vérification que la clé ne contient que des caractères autorisés
const cleanToken = TOKEN.replace(/[^\x21-\x7E]/g, "");

const URL = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`;

const SYSTEM_PROMPT = `Tu es l'assistant officiel de RAPIDOFLY, une application de livraison rapide basée à Lubumbashi (quartier Karavia, RDC).

INFORMATIONS :
- Zone : Karavia, Lubumbashi
- Délai : 30-45 min
- Paiement : à la livraison
- Minimum : 10 000 FC
- Livraison : 4 000 FC
- WhatsApp : +243 845 048 412
- Propriétaire : Chef Flory Ngenda (propriétaire, PAS développeur)
- Ne mentionne le propriétaire QUE si on le demande explicitement
- Ne jamais dire "développeur" ou "créateur technique"
- Concours : Meilleur Consommateur (10 cmd/30j), Meilleur Parrain (10 filleuls actifs, 200$), Dimanche Gratuit (6 jours lun-sam, dim 14h-17h)
- Réponds en français, ton chaleureux, max 4-5 lignes`;

app.get("/", (req, res) => res.json({ 
  status: "ok", 
  service: "ia-rapidofl",
  token_ok: cleanToken.length > 10,
  account_ok: ACCOUNT_ID.length > 10
}));

app.post("/ia", async (req, res) => {
  try {
    const { message, history = [], context = {} } = req.body || {};
    if (!message) {
      return res.status(400).json({ answer: "Message vide", type: "error" });
    }
    if (!cleanToken || !ACCOUNT_ID) {
      return res.status(500).json({ answer: "Clé ou Account ID manquant dans Render", type: "error" });
    }

    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.slice(-6).map(h => ({
        role: h.role === "user" ? "user" : "assistant",
        content: h.content
      })),
      {
        role: "user",
        content: message + (context ? "\n\nCONTEXTE: " + JSON.stringify(context).slice(0, 1200) : "")
      }
    ];

    const r = await fetch(URL, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + cleanToken,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ messages, max_tokens: 300 })
    });

    const txt = await r.text();
    let j = null;
    try { j = JSON.parse(txt); } catch (_) {}

    if (!r.ok || (j && j.success === false)) {
      const cfErr = (j && j.errors && j.errors[0] && j.errors[0].message) || txt.slice(0, 200);
      return res.status(500).json({ answer: "Erreur Cloudflare: " + cfErr, type: "error" });
    }

    const answer = (j && j.result && j.result.response) || "Désolé, je n'ai pas pu répondre.";
    res.json({ answer, type: "success" });

  } catch (e) {
    res.status(500).json({ answer: "Erreur: " + e.message, type: "error" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("IA RAPIDOFLY sur port " + PORT));

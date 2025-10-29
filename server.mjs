import express from "express";
import fetch from "node-fetch";
import dotenv from "dotenv";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 10000;
const TOKEN = process.env.PROXY_TOKEN;

const ALLOWED = ["api.bybit.com", "api.bytick.com", "api.bybitglobal.com"];

app.get("/", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get("/proxy", async (req, res) => {
  try {
    if (req.query.token !== TOKEN)
      return res.status(403).json({ error: "Forbidden (invalid token)" });

    const target = req.query.url;
    if (!target) return res.status(400).json({ error: "Missing ?url" });
    const u = new URL(target);
    if (!ALLOWED.includes(u.hostname))
      return res.status(400).json({ error: "Host not allowed", host: u.hostname });

    const headers = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36",
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9",
      "Cache-Control": "no-cache",
      Pragma: "no-cache",
      Referer: "https://www.bybit.com",
      Origin: "https://www.bybit.com",
      Connection: "keep-alive",
    };

    const r = await fetch(target, { headers });
    let text = await r.text();

    let clean = text.replace(/^[\uFEFF\xEF\xBB\xBF]+/, "").trim();
    if (clean.startsWith(")]}'")) clean = clean.slice(4);
    if (clean.startsWith("while(1);")) clean = clean.replace(/^while\(1\);/, "");
    const i = clean.indexOf("{");
    if (i > 0) clean = clean.slice(i);

    if (clean.startsWith("<") || /403\s+Forbidden/i.test(clean))
      return res.status(200).json({ error: "Bybit blocked or HTML response", preview: clean.slice(0, 150) });

    res.type("application/json").send(clean);
  } catch (e) {
    res.status(200).json({ error: e.toString() });
  }
});

app.listen(PORT, () => console.log(`Bybit proxy running on port ${PORT}`));

// server.js
const express = require("express");
const cors = require("cors");
const { scrapeWebsite, scrapeWithForm } = require("./scraper");

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Browser Automation API is running!" });
});

// ── Single URL scrape ──────────────────────────────────────────────────
app.post("/api/scrape", async (req, res) => {
  const { url } = req.body;

  if (!url || url.trim() === "") {
    return res.status(400).json({ success: false, error: "No URL provided." });
  }

  const targetUrl = url.startsWith("http") ? url : `https://${url}`;
  console.log(`\n🚀 Scraping: ${targetUrl}`);

  try {
    const data = await scrapeWebsite(targetUrl);
    res.json({ success: true, url: targetUrl, data, scrapedAt: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ── Multiple URLs scrape ───────────────────────────────────────────────
app.post("/api/scrape-multiple", async (req, res) => {
  const { urls } = req.body;

  if (!urls || !Array.isArray(urls) || urls.length === 0) {
    return res.status(400).json({ success: false, error: "No URLs provided." });
  }

  console.log(`\n🚀 Scraping ${urls.length} URLs...`);

  const results = [];

  for (const rawUrl of urls) {
    const targetUrl = rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`;
    console.log(`  → Scraping: ${targetUrl}`);

    try {
      const data = await scrapeWebsite(targetUrl);
      results.push({ success: true, url: targetUrl, data, scrapedAt: new Date().toISOString() });
    } catch (error) {
      results.push({ success: false, url: targetUrl, error: error.message, scrapedAt: new Date().toISOString() });
    }
  }

  res.json({ success: true, total: results.length, results });
});

// ── Form interaction scrape ────────────────────────────────────────────
// Opens a URL, types a search query, submits the form, returns results
app.post("/api/scrape-form", async (req, res) => {
  const { url, searchQuery, inputSelector, submitSelector } = req.body;

  if (!url || !searchQuery) {
    return res.status(400).json({
      success: false,
      error: "Both url and searchQuery are required.",
    });
  }

  const targetUrl = url.startsWith("http") ? url : `https://${url}`;
  console.log(`\n🚀 Form scrape: ${targetUrl} — query: "${searchQuery}"`);

  try {
    const data = await scrapeWithForm(targetUrl, searchQuery, {
      inputSelector,   // optional custom CSS selector for the input
      submitSelector,  // optional custom CSS selector for submit button
    });

    res.json({
      success: true,
      url: targetUrl,
      searchQuery,
      finalUrl: data.finalUrl,
      data,
      scrapedAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`✅ Backend running at http://localhost:${PORT}`);
});
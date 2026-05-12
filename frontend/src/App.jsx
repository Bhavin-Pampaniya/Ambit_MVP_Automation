// App.jsx
import { useState } from "react";
import "./App.css";

// ── Result Card Component ───────────────────────────────────────────────
function ResultCard({ result, index }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="result-site-card">
      <div className="site-card-header" onClick={() => setCollapsed(!collapsed)}>
        <div className="site-card-left">
          <span className="site-index">#{index + 1}</span>
          {result.success
            ? <span className="badge badge-green">✅ Success</span>
            : <span className="badge badge-red">❌ Failed</span>}
          <span className="site-url">{result.url}</span>
        </div>
        <div className="site-card-right">
          <span className="timestamp">🕐 {new Date(result.scrapedAt).toLocaleTimeString()}</span>
          <span className="collapse-btn">{collapsed ? "▼ Show" : "▲ Hide"}</span>
        </div>
      </div>

      {!collapsed && (
        <div className="site-card-body">
          {!result.success && (
            <div className="error-box" style={{ margin: "16px" }}>
              <strong>❌ Error:</strong> {result.error}
            </div>
          )}

          {result.success && (
            <div>
              <div className="result-card">
                <p className="section-title">📄 Page Info</p>
                <p><span className="field-label">Title:</span> {result.data.title}</p>
                <p><span className="field-label">Description:</span> {result.data.description}</p>
                {result.finalUrl && result.finalUrl !== result.url && (
                  <p>
                    <span className="field-label">Results URL:</span>
                    <span className="code-hint"> {result.finalUrl}</span>
                  </p>
                )}
              </div>

              {result.data.headings?.length > 0 && (
                <div className="result-card">
                  <p className="section-title">🔤 Headings ({result.data.headings.length})</p>
                  <ul className="plain-list">
                    {result.data.headings.map((h, i) => (
                      <li key={i}>
                        <span className={`tag tag-${h.tag}`}>{h.tag}</span>
                        {h.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.data.links?.length > 0 && (
                <div className="result-card">
                  <p className="section-title">🔗 Links ({result.data.links.length})</p>
                  <ul className="plain-list">
                    {result.data.links.map((l, i) => (
                      <li key={i}>
                        <a href={l.href} target="_blank" rel="noreferrer" className="link">{l.text}</a>
                        <span className="link-href">{l.href}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.data.images?.length > 0 && (
                <div className="result-card">
                  <p className="section-title">🖼️ Images ({result.data.images.length})</p>
                  <div className="images-grid">
                    {result.data.images.map((img, i) => (
                      <div key={i} className="image-card">
                        <img
                          src={img.src}
                          alt={img.alt}
                          className="scraped-image"
                          onError={(e) => { e.target.parentElement.style.display = "none"; }}
                        />
                        <p className="image-alt">{img.alt}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main App ────────────────────────────────────────────────────────────
function App() {
  // Tab: "multi" = scrape multiple URLs, "form" = form interaction
  const [activeTab, setActiveTab] = useState("multi");

  // ── Multi URL state ──────────────────────────────────────────────────
  const [urls, setUrls] = useState([{ id: 1, value: "" }]);
  const [results, setResults] = useState([]);

  // ── Form scrape state ────────────────────────────────────────────────
  const [formUrl, setFormUrl] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [inputSelector, setInputSelector] = useState("");
  const [submitSelector, setSubmitSelector] = useState("");
  const [formResult, setFormResult] = useState(null);

  // ── Shared state ─────────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState("");

  // ── Multi URL handlers ───────────────────────────────────────────────
  const addUrl = () => {
    const newId = urls[urls.length - 1].id + 1;
    setUrls([...urls, { id: newId, value: "" }]);
  };

  const removeUrl = (id) => {
    if (urls.length === 1) return;
    setUrls(urls.filter((u) => u.id !== id));
  };

  const updateUrl = (id, value) => {
    setUrls(urls.map((u) => (u.id === id ? { ...u, value } : u)));
  };

  const handleScrapeAll = async () => {
    const validUrls = urls.map((u) => u.value.trim()).filter((v) => v !== "");
    if (validUrls.length === 0) { setError("Please enter at least one URL."); return; }

    setLoading(true); setError(null); setResults([]); setProgress(`Scraping ${validUrls.length} URL(s)...`);

    try {
      const response = await fetch("http://localhost:3001/api/scrape-multiple", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: validUrls }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error);
      setResults(data.results);
      setProgress(`Done! Scraped ${data.total} website(s).`);
    } catch (err) {
      setError(err.message); setProgress("");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setUrls([{ id: 1, value: "" }]);
    setResults([]); setError(null); setProgress("");
  };

  // ── Form scrape handler ──────────────────────────────────────────────
  const handleFormScrape = async () => {
    if (!formUrl.trim()) { setError("Please enter a URL."); return; }
    if (!searchQuery.trim()) { setError("Please enter a search query."); return; }

    setLoading(true); setError(null); setFormResult(null);

    try {
      const response = await fetch("http://localhost:3001/api/scrape-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: formUrl,
          searchQuery,
          inputSelector: inputSelector || undefined,
          submitSelector: submitSelector || undefined,
        }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error);
      setFormResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFormReset = () => {
    setFormUrl(""); setSearchQuery("");
    setInputSelector(""); setSubmitSelector("");
    setFormResult(null); setError(null);
  };

  return (
    <div className="app">

      {/* ── Header ── */}
      <header className="header">
        <div className="header-icon">🤖</div>
        <h1>Browser Automation MVP</h1>
        <p className="subtitle">
          Powered by <strong>Playwright</strong> + <strong>Node.js</strong> + <strong>React</strong>
        </p>
      </header>

      {/* ── Tabs ── */}
      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === "multi" ? "tab-active" : ""}`}
          onClick={() => { setActiveTab("multi"); setError(null); }}
        >
          🌐 Multi URL Scraper
        </button>
        <button
          className={`tab-btn ${activeTab === "form" ? "tab-active" : ""}`}
          onClick={() => { setActiveTab("form"); setError(null); }}
        >
          📝 Form Interaction
        </button>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="error-box">
          <strong>❌ Error:</strong> {error}
        </div>
      )}

      {/* ══════════════════════════════════════════════ */}
      {/* TAB 1 — Multi URL Scraper                      */}
      {/* ══════════════════════════════════════════════ */}
      {activeTab === "multi" && (
        <>
          <section className="control-panel">
            <div className="panel-header">
              <span className="panel-title">🌐 URLs to Scrape</span>
              <span className="muted-sm">{urls.length} URL(s)</span>
            </div>

            <div className="url-list">
              {urls.map((urlItem, index) => (
                <div key={urlItem.id} className="url-row">
                  <span className="url-row-num">{index + 1}</span>
                  <input
                    type="text"
                    className="url-input"
                    placeholder={`https://example${index + 1}.com`}
                    value={urlItem.value}
                    onChange={(e) => updateUrl(urlItem.id, e.target.value)}
                    disabled={loading}
                  />
                  <button className="remove-btn" onClick={() => removeUrl(urlItem.id)} disabled={loading || urls.length === 1}>✕</button>
                </div>
              ))}
            </div>

            <div className="action-row">
              <button className="add-btn" onClick={addUrl} disabled={loading}>+ Add URL</button>
              <div className="action-right">
                <button className="reset-btn" onClick={handleReset} disabled={loading}>🔄 Reset</button>
                <button className={`scrape-btn ${loading ? "loading" : ""}`} onClick={handleScrapeAll} disabled={loading}>
                  {loading ? <><span className="spinner" /> Scraping...</> : <>🚀 Scrape All</>}
                </button>
              </div>
            </div>

            {loading && (
              <div className="status-log">
                <p>🌐 Opening browser for each URL...</p>
                <p>⏳ {progress}</p>
              </div>
            )}
            {!loading && progress && <p className="success-msg">✅ {progress}</p>}
          </section>

          {results.length > 0 && (
            <div className="results-list">
              <h2 className="results-heading">📊 Results — {results.length} website(s)</h2>
              {results.map((result, index) => (
                <ResultCard key={index} result={result} index={index} />
              ))}
            </div>
          )}

          {!loading && results.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">🌐</div>
              <p>Add URLs above and hit Scrape All.</p>
            </div>
          )}
        </>
      )}

      {/* ══════════════════════════════════════════════ */}
      {/* TAB 2 — Form Interaction                       */}
      {/* ══════════════════════════════════════════════ */}
      {activeTab === "form" && (
        <>
          <section className="control-panel">
            <div className="panel-header">
              <span className="panel-title">📝 Form Interaction</span>
            </div>

            {/* Required fields */}
            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Website URL <span className="required">*</span></label>
                <input
                  type="text"
                  className="url-input"
                  placeholder="https://www.zomato.com"
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Search Query <span className="required">*</span></label>
                <input
                  type="text"
                  className="url-input"
                  placeholder='e.g. "Pizza" or "Burger"'
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            {/* Optional advanced selectors */}
            <details className="advanced-section">
              <summary className="advanced-toggle">⚙️ Advanced — Custom Selectors (optional)</summary>
              <div className="form-grid" style={{ marginTop: "12px" }}>
                <div className="form-field">
                  <label className="form-label">Input CSS Selector</label>
                  <input
                    type="text"
                    className="url-input"
                    placeholder='e.g. input[name="search"]'
                    value={inputSelector}
                    onChange={(e) => setInputSelector(e.target.value)}
                    disabled={loading}
                  />
                  <span className="field-hint">Leave blank to auto-detect</span>
                </div>
                <div className="form-field">
                  <label className="form-label">Submit Button Selector</label>
                  <input
                    type="text"
                    className="url-input"
                    placeholder='e.g. button[type="submit"]'
                    value={submitSelector}
                    onChange={(e) => setSubmitSelector(e.target.value)}
                    disabled={loading}
                  />
                  <span className="field-hint">Leave blank — uses Enter key</span>
                </div>
              </div>
            </details>

            {/* How it works hint */}
            <div className="info-box">
              <p>🤖 Playwright will open <strong>{formUrl || "the website"}</strong>, find the search box, type <strong>"{searchQuery || "your query"}"</strong>, submit and scrape the results.</p>
            </div>

            <div className="action-row">
              <button className="reset-btn" onClick={handleFormReset} disabled={loading}>🔄 Reset</button>
              <button
                className={`scrape-btn ${loading ? "loading" : ""}`}
                onClick={handleFormScrape}
                disabled={loading}
              >
                {loading
                  ? <><span className="spinner" /> Interacting with form...</>
                  : <>🤖 Fill Form & Scrape</>}
              </button>
            </div>

            {loading && (
              <div className="status-log">
                <p>🌐 Opening browser...</p>
                <p>🔍 Locating search input on page...</p>
                <p>⌨️  Typing "{searchQuery}"...</p>
                <p>⏳ Waiting for results to load...</p>
              </div>
            )}
          </section>

          {/* Form scrape result */}
          {formResult && (
            <div className="results-list">
              <h2 className="results-heading">📊 Form Scrape Result</h2>
              <ResultCard result={{ ...formResult, scrapedAt: formResult.scrapedAt }} index={0} />
            </div>
          )}

          {!loading && !formResult && (
            <div className="empty-state">
              <div className="empty-icon">📝</div>
              <p>Enter a URL and search query above.</p>
              <p className="muted-sm">Playwright will fill the form and scrape the results page.</p>
            </div>
          )}
        </>
      )}

    </div>
  );
}

export default App;
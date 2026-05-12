// scraper.js
// Two functions:
// 1. scrapeWebsite()     — generic scrape, no interaction
// 2. scrapeWithForm()    — fills a form, submits it, scrapes results

const { chromium } = require("playwright");

// ── Shared browser launch config ───────────────────────────────────────
// Same settings used by both functions — spoofs a real Chrome browser
async function createBrowser() {
  const browser = await chromium.launch({
    headless: false,
    args: [
      "--disable-blink-features=AutomationControlled",
      "--no-sandbox",
      "--disable-setuid-sandbox",
    ],
  });

  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    viewport: { width: 1366, height: 768 },
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
    extraHTTPHeaders: {
      "Accept-Language": "en-IN,en;q=0.9",
    },
  });

  // Hide the webdriver flag from bot detection
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", {
      get: () => undefined,
    });
  });

  return { browser, context };
}

// ── 1. Generic Scraper ─────────────────────────────────────────────────
// Just opens the URL and pulls data — no form interaction
async function scrapeWebsite(targetUrl) {
  const { browser, context } = await createBrowser();
  const page = await context.newPage();

  console.log(`🌐 Navigating to: ${targetUrl}`);
  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(2000);
  console.log("✅ Page loaded. Extracting data...");

  const result = await extractPageData(page);

  await browser.close();
  return result;
}

// ── 2. Form Interaction Scraper ────────────────────────────────────────
// Fills a search input, submits the form, waits for results, scrapes them
async function scrapeWithForm(targetUrl, searchQuery, options = {}) {
  const { browser, context } = await createBrowser();
  const page = await context.newPage();

  console.log(`🌐 Navigating to: ${targetUrl}`);
  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(2000);

  // ── Step 1: Find the search input field ───────────────────────────
  // We try a list of common search input selectors used across websites
  // The first one that exists on the page wins
  const searchSelectors = [
    options.inputSelector,          // custom selector if user provided one
    'input[type="search"]',         // standard HTML search input
    'input[placeholder*="search" i]', // placeholder contains "search"
    'input[placeholder*="find" i]',   // placeholder contains "find"
    'input[placeholder*="restaurant" i]',
    'input[placeholder*="food" i]',
    'input[name="q"]',              // Google-style query param
    'input[name="query"]',
    'input[name="search"]',
    "#search-input",
    ".search-input",
    "#search",
  ].filter(Boolean); // remove undefined if no custom selector given

  let inputFound = false;

  for (const selector of searchSelectors) {
    try {
      // Check if this selector exists on the page
      const el = await page.$(selector);
      if (el) {
        console.log(`🔍 Found search input: ${selector}`);

        // Click the input to focus it (like a real user would)
        await el.click();
        await page.waitForTimeout(500);

        // Clear any existing text, then type the search query
        await el.fill("");
        await el.type(searchQuery, { delay: 80 }); // delay: 80ms mimics human typing

        console.log(`⌨️  Typed: "${searchQuery}"`);
        inputFound = true;
        break;
      }
    } catch (e) {
      // This selector didn't work — try the next one
      continue;
    }
  }

  if (!inputFound) {
    await browser.close();
    throw new Error(
      `Could not find a search input on this page. Try providing a custom CSS selector.`
    );
  }

  // ── Step 2: Submit the form ────────────────────────────────────────
  // Try clicking a search button first, fall back to pressing Enter
  const submitSelectors = [
    options.submitSelector,         // custom submit selector if provided
    'button[type="submit"]',
    'button[aria-label*="search" i]',
    ".search-btn",
    "#search-btn",
    "#search-button",
  ].filter(Boolean);

  let submitted = false;

  for (const selector of submitSelectors) {
    try {
      const btn = await page.$(selector);
      if (btn) {
        await btn.click();
        console.log(`🖱️  Clicked submit button: ${selector}`);
        submitted = true;
        break;
      }
    } catch (e) {
      continue;
    }
  }

  // If no submit button found, press Enter — works on most search forms
  if (!submitted) {
    await page.keyboard.press("Enter");
    console.log("⏎  Pressed Enter to submit");
  }

  // ── Step 3: Wait for results to load ──────────────────────────────
  // After submitting, we wait for the page to update with results
  // waitUntil: "networkidle" means we wait until network requests stop firing
  console.log("⏳ Waiting for results to load...");
  try {
    await page.waitForNavigation({
      waitUntil: "networkidle",
      timeout: 15000,
    });
  } catch (e) {
    // Some sites load results without a full page navigation (React/SPA sites)
    // In that case waitForNavigation times out — we just wait a bit instead
    console.log("ℹ️  No navigation detected — waiting for dynamic content...");
    await page.waitForTimeout(3000);
  }

  console.log("✅ Results loaded. Extracting data...");

  // ── Step 4: Extract data from the results page ─────────────────────
  const result = await extractPageData(page);

  // Also capture the final URL after form submission
  // (useful to see what search URL the site generated)
  result.finalUrl = page.url();

  await browser.close();
  return result;
}

// ── Shared data extraction logic ───────────────────────────────────────
// Used by both scrapeWebsite() and scrapeWithForm()
// Pulls title, description, headings, links, images from any page
async function extractPageData(page) {
  return await page.evaluate(() => {
    const title = document.title || "No title found";

    const metaDesc = document.querySelector('meta[name="description"]');
    const description = metaDesc
      ? metaDesc.getAttribute("content")
      : "No description found";

    const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
      .map((h) => ({
        tag: h.tagName.toLowerCase(),
        text: h.textContent.trim(),
      }))
      .filter((h) => h.text.length > 0 && h.text.length < 200)
      .slice(0, 20);

    const links = Array.from(document.querySelectorAll("a[href]"))
      .map((a) => ({
        text: a.textContent.trim(),
        href: a.href,
      }))
      .filter((l) => l.text.length > 0 && l.href.startsWith("http"))
      .slice(0, 20);

    const images = Array.from(document.querySelectorAll("img"))
      .map((img) => ({
        alt: img.alt || "No alt text",
        src: img.src,
      }))
      .filter((img) => img.src.startsWith("http") && !img.src.includes(".gif"))
      .slice(0, 20);

    return { title, description, headings, links, images };
  });
}

module.exports = { scrapeWebsite, scrapeWithForm };
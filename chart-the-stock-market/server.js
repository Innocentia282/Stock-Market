/**
 * Chart the Stock Market — backend
 *
 * Express serves the static frontend and a small REST API for adding /
 * removing stocks. A `ws` WebSocket server broadcasts every change (and a
 * periodic simulated price tick) to all connected clients, so every open
 * browser tab stays in sync in real time.
 *
 * NOTE ON PRICE DATA
 * Free real-time stock quote APIs are unreliable / require keys and change
 * often, and the original freeCodeCamp proxy for this project has been
 * retired. To keep this demo runnable out of the box with zero API keys,
 * prices are generated with a simple random-walk simulation seeded from
 * realistic starting prices. If you want live data, swap `genHistory` /
 * the setInterval tick in this file for calls to a real quote API (e.g.
 * Finnhub, Twelve Data, Alpha Vantage) — everything else (WebSocket
 * broadcast, add/remove, charting) works the same either way.
 */

const path = require("path");
const express = require("express");
const http = require("http");
const { WebSocketServer, WebSocket } = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ---- In-memory stock store -------------------------------------------------
// Map<symbol, { symbol, prices: [{ time, price }] }>
const stocks = new Map();

const SEED_PRICES = {
  GOOG: 2800.15,
  AAPL: 175.3,
  MSFT: 330.8,
  AMZN: 140.2,
  META: 300.55,
  TSLA: 250.4,
  NFLX: 450.9,
  NVDA: 480.6,
  JPM: 150.1,
  DIS: 90.25,
};

const HISTORY_LENGTH = 30;
const MAX_HISTORY = 60;
const TICK_MS = 4000;

function randomWalk(price) {
  const drift = (Math.random() - 0.5) * price * 0.02;
  return Math.max(0.5, Number((price + drift).toFixed(2)));
}

function genHistory(symbol) {
  let price = SEED_PRICES[symbol] || Number((30 + Math.random() * 470).toFixed(2));
  const now = Date.now();
  const points = [];
  for (let i = HISTORY_LENGTH; i >= 0; i--) {
    price = randomWalk(price);
    points.push({ time: now - i * 60000, price });
  }
  return points;
}

function broadcast(message) {
  const payload = JSON.stringify(message);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) client.send(payload);
  });
}

// Simulated live ticks for every tracked stock.
setInterval(() => {
  if (stocks.size === 0) return;
  stocks.forEach((stock) => {
    const last = stock.prices[stock.prices.length - 1];
    stock.prices.push({ time: Date.now(), price: randomWalk(last.price) });
    if (stock.prices.length > MAX_HISTORY) stock.prices.shift();
  });
  broadcast({ type: "PRICE_UPDATE", stocks: Array.from(stocks.values()) });
}, TICK_MS);

// ---- REST API ---------------------------------------------------------------
app.get("/api/stocks", (req, res) => {
  res.json(Array.from(stocks.values()));
});

app.post("/api/stocks", (req, res) => {
  const raw = req.body && req.body.symbol;
  if (!raw || typeof raw !== "string") {
    return res.status(400).json({ error: "A stock symbol is required." });
  }
  const symbol = raw.trim().toUpperCase();
  if (!/^[A-Z.]{1,6}$/.test(symbol)) {
    return res.status(400).json({ error: `"${raw}" isn't a valid ticker symbol.` });
  }

  if (!stocks.has(symbol)) {
    const stock = { symbol, prices: genHistory(symbol) };
    stocks.set(symbol, stock);
    broadcast({ type: "STOCK_ADDED", stock });
  }
  res.status(201).json(stocks.get(symbol));
});

app.delete("/api/stocks/:symbol", (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  if (stocks.has(symbol)) {
    stocks.delete(symbol);
    broadcast({ type: "STOCK_REMOVED", symbol });
  }
  res.json({ ok: true });
});

// ---- WebSocket --------------------------------------------------------------
wss.on("connection", (ws) => {
  ws.send(JSON.stringify({ type: "INIT", stocks: Array.from(stocks.values()) }));
});

// Seed a couple of starter stocks so the board isn't empty on first load.
["GOOG", "AAPL"].forEach((symbol) => {
  stocks.set(symbol, { symbol, prices: genHistory(symbol) });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Chart the Stock Market running at http://localhost:${PORT}`);
});

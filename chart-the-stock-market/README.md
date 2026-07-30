# Chart the Stock Market

A full-stack JavaScript app that plots recent trend lines for a set of
stocks, lets anyone add or remove tickers, and pushes every change to all
connected browsers in real time over WebSockets — built to satisfy the
freeCodeCamp "Chart the Stock Market" user stories:

- View a graph of recent trend lines for each added stock.
- Add new stocks by symbol.
- Remove stocks.
- See changes in real time when *any* other user adds or removes a stock
  (via WebSockets).

## Stack

- **Backend:** Node.js, Express, `ws` (WebSocket server)
- **Frontend:** Vanilla HTML/CSS/JS + [Chart.js](https://www.chartjs.org/) (via CDN)
- **State:** in-memory on the server (no database needed to run the demo)

## Price data

Free real-time quote APIs typically require an API key and change terms
often, and the original freeCodeCamp price proxy for this project is no
longer available. So this demo **simulates** prices with a random walk
seeded from realistic starting values, and ticks every 4 seconds — this
keeps the app runnable instantly with zero configuration while still
satisfying every user story (trend lines, add/remove, live sync across
clients).

If you want real quotes, replace `genHistory()` and the `setInterval` tick
in `server.js` with calls to a real market-data API (e.g. Finnhub, Twelve
Data, Alpha Vantage) — everything else (the WebSocket broadcast, REST
routes, and the chart) works unchanged.

## Run locally

```bash
npm install
npm start
```

Then open **http://localhost:3000**. Open it in two tabs to see the
real-time sync: add or remove a symbol in one tab and watch it update in
the other instantly.

## Project structure

```
chart-the-stock-market/
├── server.js          # Express app + WebSocket server + REST API + price simulation
├── package.json
└── public/
    ├── index.html      # Page shell
    ├── style.css        # "Trading terminal" themed styling
    └── script.js        # WebSocket client, Chart.js rendering, add/remove UI
```

## REST API

| Method | Route               | Description                          |
|--------|---------------------|---------------------------------------|
| GET    | `/api/stocks`       | List all currently tracked stocks     |
| POST   | `/api/stocks`       | Add a stock — body: `{ "symbol": "AAPL" }` |
| DELETE | `/api/stocks/:symbol` | Remove a stock                      |

Every add/remove and each simulated price tick is also broadcast to all
connected WebSocket clients as one of:

```
{ "type": "INIT",          "stocks": [...] }
{ "type": "STOCK_ADDED",   "stock": {...} }
{ "type": "STOCK_REMOVED", "symbol": "AAPL" }
{ "type": "PRICE_UPDATE",  "stocks": [...] }
```

## Deploying a public demo

This is a plain Node.js + Express app, so it deploys as-is to any Node
host. A few free/low-cost options that work well for freeCodeCamp
projects:

**Render** (render.com)
1. Push this folder to a GitHub repo.
2. New → Web Service → connect the repo.
3. Build command: `npm install` · Start command: `npm start`.
4. Deploy — Render gives you a public `https://your-app.onrender.com` URL
   (WebSockets work out of the box on Render's web services).

**Railway** (railway.app) / **Fly.io** — same idea: connect the repo (or
`railway up` / `fly deploy` from the CLI), no config changes needed.

**Glitch** (glitch.com) — import the GitHub repo or drag-and-drop the
project; Glitch runs `npm start` automatically.

Whichever host you pick, once it's live, submit that URL as your
**Solution Link**, and your GitHub repo URL as the optional **GitHub
Link**, on the freeCodeCamp project page.

## Notes

- Ticker symbols are validated to 1–6 letters (optionally with a `.`, e.g.
  `BRK.B`) before being added.
- The app seeds `GOOG` and `AAPL` on startup so the board and chart aren't
  empty on first load — remove that block near the bottom of `server.js`
  if you'd rather start with an empty board.

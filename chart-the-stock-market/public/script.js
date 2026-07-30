(() => {
  "use strict";

  const PALETTE = [
    "#f0b429", "#3ddc84", "#5aa9ff", "#ff8fb1",
    "#c792ea", "#7ee787", "#ff9d5c", "#63d2ff",
  ];

  /** @type {Map<string, {symbol:string, prices:{time:number, price:number}[]}>} */
  let stocks = new Map();
  let chart = null;

  const el = {
    list: document.getElementById("stock-list"),
    form: document.getElementById("add-form"),
    input: document.getElementById("symbol-input"),
    error: document.getElementById("error"),
    empty: document.getElementById("empty-state"),
    connDot: document.getElementById("conn-dot"),
    connLabel: document.getElementById("conn-label"),
    tape: document.getElementById("tape"),
    tapeDup: document.getElementById("tape-dup"),
  };

  function colorFor(symbol) {
    let hash = 0;
    for (const ch of symbol) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
    return PALETTE[hash % PALETTE.length];
  }

  function lastTwo(stock) {
    const n = stock.prices.length;
    return {
      price: stock.prices[n - 1]?.price ?? 0,
      prev: stock.prices[n - 2]?.price ?? stock.prices[n - 1]?.price ?? 0,
    };
  }

  // ---------------- Chart ----------------
  function initChart() {
    const ctx = document.getElementById("chart").getContext("2d");
    chart = new Chart(ctx, {
      type: "line",
      data: { datasets: [] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: "nearest", intersect: false },
        plugins: {
          legend: {
            labels: { color: "#e8e6e1", usePointStyle: true, boxWidth: 8, font: { family: "IBM Plex Mono", size: 11 } },
          },
          tooltip: {
            backgroundColor: "#181d1f",
            borderColor: "#262c2e",
            borderWidth: 1,
            titleFont: { family: "IBM Plex Mono", size: 11 },
            bodyFont: { family: "IBM Plex Mono", size: 11 },
            callbacks: {
              title: (items) => (items.length ? (items[0].parsed.x === 0 ? "now" : `${items[0].parsed.x}m`) : ""),
              label: (item) => `${item.dataset.label}  $${item.parsed.y.toFixed(2)}`,
            },
          },
        },
        scales: {
          x: {
            type: "linear",
            ticks: {
              color: "#8b9296",
              font: { family: "IBM Plex Mono", size: 10 },
              callback: (v) => (v === 0 ? "now" : `${v}m`),
            },
            grid: { color: "rgba(255,255,255,0.05)" },
          },
          y: {
            ticks: {
              color: "#8b9296",
              font: { family: "IBM Plex Mono", size: 10 },
              callback: (v) => `$${v}`,
            },
            grid: { color: "rgba(255,255,255,0.05)" },
          },
        },
      },
    });
  }

  function toDataset(stock) {
    const n = stock.prices.length;
    const color = colorFor(stock.symbol);
    return {
      label: stock.symbol,
      data: stock.prices.map((p, i) => ({ x: i - (n - 1), y: p.price })),
      borderColor: color,
      backgroundColor: color,
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 3,
      tension: 0.25,
    };
  }

  function renderChart() {
    chart.data.datasets = Array.from(stocks.values()).map(toDataset);
    chart.update("none");
  }

  // ---------------- Blotter list ----------------
  function renderList() {
    el.list.innerHTML = "";
    el.empty.style.display = stocks.size === 0 ? "flex" : "none";

    Array.from(stocks.values())
      .sort((a, b) => a.symbol.localeCompare(b.symbol))
      .forEach((stock) => {
        const { price, prev } = lastTwo(stock);
        const delta = price - prev;
        const dir = delta > 0.004 ? "up" : delta < -0.004 ? "down" : "flat";
        const arrow = dir === "up" ? "▲" : dir === "down" ? "▼" : "•";

        const li = document.createElement("li");

        const symbolSpan = document.createElement("span");
        symbolSpan.className = "symbol";
        const swatch = document.createElement("span");
        swatch.className = "swatch";
        swatch.style.background = colorFor(stock.symbol);
        symbolSpan.append(swatch, document.createTextNode(stock.symbol));

        const priceSpan = document.createElement("span");
        priceSpan.className = "price";
        priceSpan.textContent = `$${price.toFixed(2)}`;

        const changeSpan = document.createElement("span");
        changeSpan.className = `change ${dir}`;
        changeSpan.textContent = `${arrow} ${Math.abs(delta).toFixed(2)}`;

        const removeBtn = document.createElement("button");
        removeBtn.className = "remove-btn";
        removeBtn.type = "button";
        removeBtn.textContent = "✕";
        removeBtn.setAttribute("aria-label", `Remove ${stock.symbol}`);
        removeBtn.addEventListener("click", () => removeStock(stock.symbol));

        li.append(symbolSpan, priceSpan, changeSpan, removeBtn);
        el.list.appendChild(li);
      });
  }

  // ---------------- Ticker tape (signature element) ----------------
  function renderTape() {
    if (stocks.size === 0) {
      el.tape.textContent = "Waiting for symbols to be added to the board…";
      el.tapeDup.textContent = "";
      return;
    }
    const frag = () => {
      const wrap = document.createDocumentFragment();
      Array.from(stocks.values())
        .sort((a, b) => a.symbol.localeCompare(b.symbol))
        .forEach((stock) => {
          const { price, prev } = lastTwo(stock);
          const delta = price - prev;
          const dir = delta > 0.004 ? "up" : delta < -0.004 ? "down" : "";
          const span = document.createElement("span");
          if (dir) span.className = dir;
          const arrow = delta > 0.004 ? "▲" : delta < -0.004 ? "▼" : "–";
          span.textContent = `${stock.symbol} $${price.toFixed(2)} ${arrow}`;
          wrap.appendChild(span);
        });
      return wrap;
    };
    el.tape.innerHTML = "";
    el.tapeDup.innerHTML = "";
    el.tape.appendChild(frag());
    el.tapeDup.appendChild(frag());
  }

  function renderAll() {
    renderList();
    renderChart();
    renderTape();
  }

  // ---------------- REST calls ----------------
  async function addStock(symbol) {
    el.error.textContent = "";
    try {
      const res = await fetch("/api/stocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add that symbol.");
    } catch (err) {
      el.error.textContent = err.message;
    }
  }

  async function removeStock(symbol) {
    await fetch(`/api/stocks/${encodeURIComponent(symbol)}`, { method: "DELETE" });
  }

  el.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const symbol = el.input.value.trim();
    if (symbol) addStock(symbol);
    el.input.value = "";
    el.input.focus();
  });

  // ---------------- WebSocket ----------------
  function connect() {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${location.host}`);

    ws.addEventListener("open", () => {
      el.connDot.className = "conn-dot connected";
      el.connLabel.textContent = "live";
    });

    ws.addEventListener("close", () => {
      el.connDot.className = "conn-dot disconnected";
      el.connLabel.textContent = "reconnecting…";
      setTimeout(connect, 1500);
    });

    ws.addEventListener("error", () => ws.close());

    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      switch (msg.type) {
        case "INIT":
        case "PRICE_UPDATE":
          stocks = new Map(msg.stocks.map((s) => [s.symbol, s]));
          renderAll();
          break;
        case "STOCK_ADDED":
          stocks.set(msg.stock.symbol, msg.stock);
          renderAll();
          break;
        case "STOCK_REMOVED":
          stocks.delete(msg.symbol);
          renderAll();
          break;
      }
    });
  }

  initChart();
  connect();
})();

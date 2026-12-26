(() => {
  const DEFAULT_CHECKS = [
    {
      id: "self",
      name: "App (GitHub Pages)",
      url: "./manifest.webmanifest",
      description: "Acceso al propio servidor de la app"
    },
    {
      id: "github",
      name: "GitHub API",
      url: "https://api.github.com/zen",
      description: "Conectividad HTTPS + CORS con GitHub"
    },
    {
      id: "jsonplaceholder",
      name: "API REST pública",
      url: "https://jsonplaceholder.typicode.com/todos/1",
      description: "Respuesta JSON externa"
    }
  ];

  const els = {
    statusDot: document.getElementById("statusDot"),
    statusHeading: document.getElementById("status-heading"),
    statusBadge: document.getElementById("statusBadge"),
    avgLatency: document.getElementById("avgLatency"),
    netType: document.getElementById("netType"),
    downlink: document.getElementById("downlink"),
    runAllBtn: document.getElementById("runAllBtn"),
    lastChecked: document.getElementById("lastChecked"),
    checksList: document.getElementById("checksList"),
    customForm: document.getElementById("customForm"),
    customUrl: document.getElementById("customUrl"),
    customMethod: document.getElementById("customMethod"),
    customTestBtn: document.getElementById("customTestBtn"),
    customResult: document.getElementById("customResult"),
    infoPlatform: document.getElementById("infoPlatform"),
    infoScreen: document.getElementById("infoScreen"),
    infoProtocol: document.getElementById("infoProtocol"),
    infoLang: document.getElementById("infoLang"),
    historyList: document.getElementById("historyList"),
    clearLogBtn: document.getElementById("clearLogBtn"),
    themeToggle: document.getElementById("themeToggle"),
    themeIcon: document.getElementById("themeIcon")
  };

  const history = [];

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function initTheme() {
    const saved = localStorage.getItem("pm_theme");
    const theme = saved || "dark";
    applyTheme(theme);

    els.themeToggle.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      applyTheme(next);
      localStorage.setItem("pm_theme", next);
    });
  }

  function applyTheme(theme) {
    if (theme === "light") {
      document.documentElement.dataset.theme = "light";
      els.themeIcon.textContent = "🌙";
    } else {
      delete document.documentElement.dataset.theme;
      els.themeIcon.textContent = "☀️";
    }
  }

  function updateNetworkBanner() {
    const online = navigator.onLine;
    els.statusDot.className = `dot ${online ? "dot-online" : "dot-offline"}`;
    els.statusHeading.textContent = online ? "Conectado a internet" : "Sin conexión a internet";

    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn) {
      const typeLabel = [conn.type, conn.effectiveType].filter(Boolean).join(" · ").toUpperCase();
      els.netType.textContent = typeLabel || "Detectada";
      els.downlink.textContent = typeof conn.downlink === "number" ? `${conn.downlink} Mbps` : "--";
    } else {
      els.netType.textContent = online ? "Activa" : "Inactiva";
      els.downlink.textContent = "No expuesta";
    }

    if (!online) {
      els.statusBadge.textContent = "Offline";
      els.statusBadge.className = "badge badge-err";
    }
  }

  function renderDeviceInfo() {
    const uaData = navigator.userAgentData;
    const platform = (uaData && uaData.platform) || navigator.platform || "Desconocida";
    const mobileTag = (uaData && typeof uaData.mobile === "boolean")
      ? (uaData.mobile ? " (Móvil)" : " (Escritorio)")
      : (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? " (Móvil)" : "");

    els.infoPlatform.textContent = `${platform}${mobileTag}`;
    els.infoScreen.textContent = `${window.innerWidth} × ${window.innerHeight}px (@${window.devicePixelRatio || 1}x)`;
    els.infoProtocol.textContent = window.location.protocol.replace(":", "").toUpperCase();
    els.infoLang.textContent = navigator.language || "es";
  }

  async function probeEndpoint(url, method = "GET", timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const cacheBuster = url.includes("?") ? `&_t=${Date.now()}` : `?_t=${Date.now()}`;
    const targetUrl = url.startsWith("./") ? `${url}${cacheBuster}` : url;
    const start = performance.now();

    try {
      const response = await fetch(targetUrl, {
        method,
        cache: "no-store",
        mode: "cors",
        signal: controller.signal
      });
      const elapsed = Math.round(performance.now() - start);
      clearTimeout(timer);

      return {
        ok: response.ok,
        status: response.status,
        statusText: response.statusText || (response.ok ? "OK" : "Error"),
        ms: elapsed,
        contentType: response.headers.get("content-type") || "desconocido",
        error: null
      };
    } catch (err) {
      const elapsed = Math.round(performance.now() - start);
      clearTimeout(timer);

      let reason = "No se pudo conectar (posible bloqueo CORS, DNS o red).";
      if (err && err.name === "AbortError") {
        reason = `Tiempo de espera agotado (${timeoutMs / 1000}s).`;
      } else if (!navigator.onLine) {
        reason = "El dispositivo está sin conexión.";
      } else if (window.location.protocol === "https:" && url.startsWith("http://")) {
        reason = "Bloqueado por navegador: una app HTTPS no puede llamar a HTTP sin TLS (Mixed Content).";
      }

      return {
        ok: false,
        status: 0,
        statusText: "FALLO",
        ms: elapsed,
        contentType: null,
        error: reason
      };
    }
  }

  function latencyBadge(ms, ok) {
    if (!ok) return { text: "Error", cls: "badge-err" };
    if (ms < 250) return { text: `${ms} ms`, cls: "badge-ok" };
    if (ms < 700) return { text: `${ms} ms`, cls: "badge-warn" };
    return { text: `${ms} ms`, cls: "badge-err" };
  }

  function renderCheckPlaceholder() {
    els.checksList.innerHTML = DEFAULT_CHECKS.map((item) => `
      <li class="check-item" data-id="${item.id}">
        <div class="check-meta">
          <div class="check-name">${item.name}</div>
          <div class="check-detail">Probando…</div>
        </div>
        <span class="badge badge-neutral">…</span>
      </li>
    `).join("");
  }

  function addHistoryEntry(label, ok, detail) {
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    history.unshift({ time, label, ok, detail });
    if (history.length > 8) history.pop();
    renderHistory();
  }

  function renderHistory() {
    if (history.length === 0) {
      els.historyList.innerHTML = `<li class="muted empty-state">Aún no hay pruebas registradas.</li>`;
      return;
    }

    els.historyList.innerHTML = history.map((entry) => `
      <li class="history-item">
        <span><strong>${escapeHtml(entry.time)}</strong> · ${escapeHtml(entry.label)}</span>
        <span class="badge ${entry.ok ? "badge-ok" : "badge-err"}">${escapeHtml(entry.detail)}</span>
      </li>
    `).join("");
  }

  async function runAllChecks() {
    els.runAllBtn.disabled = true;
    els.runAllBtn.querySelector(".btn-label").textContent = "Probando conexión…";
    renderCheckPlaceholder();

    const results = await Promise.all(
      DEFAULT_CHECKS.map(async (item) => {
        const res = await probeEndpoint(item.url, "GET");
        return { item, res };
      })
    );

    const successfulTimes = [];
    let passed = 0;

    els.checksList.innerHTML = results.map(({ item, res }) => {
      if (res.ok) {
        passed += 1;
        successfulTimes.push(res.ms);
      }
      const badge = latencyBadge(res.ms, res.ok);
      const detail = res.ok
        ? `HTTP ${res.status} · ${item.description}`
        : (res.error || `HTTP ${res.status} ${res.statusText}`);

      return `
        <li class="check-item">
          <div class="check-meta">
            <div class="check-name">${escapeHtml(item.name)}</div>
            <div class="check-detail">${escapeHtml(detail)}</div>
          </div>
          <span class="badge ${badge.cls}">${escapeHtml(badge.text)}</span>
        </li>
      `;
    }).join("");

    const avg = successfulTimes.length
      ? Math.round(successfulTimes.reduce((a, b) => a + b, 0) / successfulTimes.length)
      : null;

    els.avgLatency.textContent = avg !== null ? `${avg} ms` : "Error";
    els.lastChecked.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    if (passed === DEFAULT_CHECKS.length) {
      els.statusBadge.textContent = avg < 300 ? "Excelente" : "Estable";
      els.statusBadge.className = "badge badge-ok";
    } else if (passed > 0) {
      els.statusBadge.textContent = `Parcial (${passed}/${DEFAULT_CHECKS.length})`;
      els.statusBadge.className = "badge badge-warn";
    } else {
      els.statusBadge.textContent = "Sin respuesta";
      els.statusBadge.className = "badge badge-err";
    }

    addHistoryEntry(
      `Test completo (${passed}/${DEFAULT_CHECKS.length})`,
      passed === DEFAULT_CHECKS.length,
      avg !== null ? `${avg} ms` : "Fallo"
    );

    els.runAllBtn.disabled = false;
    els.runAllBtn.querySelector(".btn-label").textContent = "Volver a probar conexión";
  }

  async function handleCustomSubmit(event) {
    event.preventDefault();
    const rawUrl = els.customUrl.value.trim();
    const method = els.customMethod.value;

    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      showCustomResult(false, "URL inválida. Incluye https:// al principio (ej. https://mi-api.com/health).");
      return;
    }

    els.customTestBtn.disabled = true;
    els.customTestBtn.textContent = "Probando…";

    const res = await probeEndpoint(parsed.href, method);

    if (res.ok) {
      showCustomResult(
        true,
        `<strong>Conexión exitosa</strong> · HTTP ${escapeHtml(res.status)} en <strong>${escapeHtml(res.ms)} ms</strong><br>Tipo: ${escapeHtml(res.contentType)}`
      );
      addHistoryEntry(parsed.hostname, true, `${res.ms} ms`);
    } else {
      showCustomResult(
        false,
        `<strong>No se pudo conectar</strong> (${escapeHtml(res.ms)} ms)<br>${escapeHtml(res.error || `HTTP ${res.status} ${res.statusText}`)}`
      );
      addHistoryEntry(parsed.hostname, false, res.status ? `HTTP ${res.status}` : "Error");
    }

    els.customTestBtn.disabled = false;
    els.customTestBtn.textContent = "Probar URL";
  }

  function showCustomResult(ok, html) {
    els.customResult.className = `custom-result ${ok ? "ok" : "err"}`;
    els.customResult.innerHTML = html;
  }

  initTheme();
  renderDeviceInfo();
  updateNetworkBanner();

  window.addEventListener("online", () => {
    updateNetworkBanner();
    runAllChecks();
  });
  window.addEventListener("offline", updateNetworkBanner);
  window.addEventListener("resize", renderDeviceInfo);

  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn && typeof conn.addEventListener === "function") {
    conn.addEventListener("change", updateNetworkBanner);
  }

  els.runAllBtn.addEventListener("click", runAllChecks);
  els.customForm.addEventListener("submit", handleCustomSubmit);
  els.clearLogBtn.addEventListener("click", () => {
    history.length = 0;
    renderHistory();
  });

  runAllChecks();
})();

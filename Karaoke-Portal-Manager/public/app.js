const panel = document.querySelector("#output-panel");
const outputTitle = document.querySelector("#output-title");
const output = document.querySelector("#output");

function show(title, text = "") {
  panel.classList.add("open");
  outputTitle.textContent = title;
  output.textContent = text || "Working…";
}

document.querySelector("#close-output").addEventListener("click", () => panel.classList.remove("open"));
document.querySelector("#close-output").textContent = "Hide output (process continues)";

async function post(url, body) {
  const response = await fetch(url, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(body) });
  return { http:response.status, data:await response.json() };
}

function formatResult(result) {
  if (!result) return "";
  if (Array.isArray(result.results)) {
    return result.results.map(formatResult).filter(Boolean).join("\n");
  }
  if (result.export?.message) {
    const processName = result.label ? ` ${result.label}` : "";
    return `Process${processName}: ${result.status}\n${result.export.message}`;
  }
  if (result.status) {
    const processName = result.label ? ` ${result.label}` : "";
    return `Process${processName}: ${result.status}`;
  }
  const text = [result.stdout, result.stderr, result.error].filter(Boolean).join("\n").trim();
  const readableText = text.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "");
  return readableText || `Exit code: ${result.exitCode ?? "unknown"}`;
}

document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", async () => {
  const id = button.dataset.action;
  show(button.textContent.trim(), "Running…");
  const result = await post("/api/action", { id });
  const succeeded = result.data.ok === true;
  show(`${button.textContent.trim()} — ${succeeded ? "Completed successfully" : "Failed"}`, formatResult(result.data));
}));

document.querySelectorAll("[data-confirm-action]").forEach(button => button.addEventListener("click", async () => {
  if (!confirm(`Deploy ${button.textContent.trim()}?`)) return;
  const id = button.dataset.confirmAction;
  show(button.textContent.trim(), "Running deployment…");
  const result = await post("/api/action", { id, confirm:true });
  const succeeded = result.data.ok === true;
  const status = succeeded ? "Deployment completed successfully" : "Deployment failed";
  const outputText = formatResult(result.data);
  const hostingUrl = outputText.match(/https?:\/\/[^\s]+\.web\.app[^\s]*/i)?.[0];
  show(`${button.textContent.trim()} — ${status}`, [
    outputText,
    succeeded ? "\nYou can now continue to/open the production app." : "",
    succeeded && hostingUrl ? `Production URL: ${hostingUrl}` : ""
  ].filter(Boolean).join("\n"));
}));

document.querySelectorAll("[data-special]").forEach(button => button.addEventListener("click", async () => {
  show(button.textContent.trim(), "Opening…");
  const body = { id:button.dataset.special };
  if (button.dataset.mode) body.mode = button.dataset.mode;
  const result = await post("/api/special", body);
  show(button.textContent.trim(), formatResult(result.data) || "Opened.");
}));

document.querySelectorAll("[data-start]").forEach(button => button.addEventListener("click", async () => {
  show(button.textContent.trim(), "Starting…\n\nHiding this panel does not stop the process.");
  const result = await post("/api/start", { id:button.dataset.start });
  show(button.textContent.trim(), `${formatResult(result.data) || "Process start requested."}\n\nHiding this panel does not stop the process.`);
  setTimeout(async () => {
    try {
      const processes = await (await fetch("/api/processes")).json();
      const record = processes[button.dataset.start];
      if (record) show(button.textContent.trim(), `Status: ${record.status}${record.logs ? `\n\n${record.logs}` : ""}${record.exitCode != null ? `\nExit code: ${record.exitCode}` : ""}`);
    } catch {}
  }, 1200);
  refreshProcesses();
}));

document.querySelectorAll("[data-stop]").forEach(button => button.addEventListener("click", async () => {
  show(
    button.textContent.trim(),
    button.dataset.stop === "emulators"
      ? "Stopping staging services…\n\nExporting emulator data to emulator-data…"
      : "Stopping…"
  );
  const result = await post("/api/stop", { id:button.dataset.stop });
  show(
    button.textContent.trim(),
    formatResult(result.data) ||
      (button.dataset.stop === "emulators" ? "Emulator export requested." : "Stop requested.")
  );
  refreshProcesses();
}));

const sections = [...document.querySelectorAll(".section")];
document.querySelectorAll(".mode-tabs button").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".mode-tabs button").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  const filter = button.dataset.filter;
  document.body.classList.toggle("filter-on", filter !== "all");
  sections.forEach(section => {
    section.style.display = filter === "all" || section.dataset.section === filter ? "block" : "none";
  });
}));

async function refreshProcesses() {
  try {
    const response = await fetch("/api/processes");
    const processes = await response.json();
    const running = Object.values(processes).filter(item => item.status === "running").length;
    document.querySelector("#health").textContent = running ? `${running} process(es) running` : "ready";

    const appLabels = ["app-emulator"];
    const anyAppRunning = appLabels.some(label => processes[label]?.status === "running");

    document.querySelectorAll("[data-start]").forEach(button => {
      const label = button.dataset.start;
      if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
      if (label.startsWith("app-")) {
        const thisRunning = processes[label]?.status === "running";
        button.disabled = anyAppRunning;
        button.title = anyAppRunning ? "Another app process is running. Stop app processes before starting a different mode." : "";
        button.textContent = thisRunning ? "Started" : button.dataset.originalText;
      } else {
        button.disabled = processes[label]?.status === "running";
        button.textContent = processes[label]?.status === "running" ? "Started" : button.dataset.originalText;
      }
      const card = button.closest(".card");
      if (!card) return;
      let status = card.querySelector(".process-status");
      if (!status) {
        status = document.createElement("div");
        status.className = "process-status";
        card.insertBefore(status, card.querySelector("h3"));
      }
      const isRunning = label.startsWith("app-") ? processes[label]?.status === "running" : processes[label]?.status === "running";
      status.textContent = isRunning ? "Status: Running" : "Status: Stopped";
      status.className = `process-status ${isRunning ? "running" : "stopped"}`;
    });

    document.querySelectorAll("[data-stop]").forEach(button => {
      const label = button.dataset.stop;
      const isRunning = label === "app" ? anyAppRunning : processes[label]?.status === "running";
      button.disabled = !isRunning;
      button.title = isRunning ? "" : "This process is not running";
    });
  } catch {
    document.querySelector("#health").textContent = "console unavailable";
  }
}

refreshProcesses();
setInterval(refreshProcesses, 3000);

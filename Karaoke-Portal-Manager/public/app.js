const panel = document.querySelector("#output-panel");
const outputTitle = document.querySelector("#output-title");
const output = document.querySelector("#output");

function show(title, text = "") {
  panel.classList.add("open");
  outputTitle.textContent = title;
  output.textContent = text || "Working…";
}

document.querySelector("#close-output").addEventListener("click", () => panel.classList.remove("open"));

async function post(url, body) {
  const response = await fetch(url, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(body) });
  return { http:response.status, data:await response.json() };
}

function formatResult(result) {
  if (!result) return "";
  if (result.status) {
    const processName = result.label ? ` ${result.label}` : "";
    return `Process${processName}: ${result.status}`;
  }
  return [result.stdout, result.stderr, result.error].filter(Boolean).join("\n").trim() || `Exit code: ${result.exitCode ?? "unknown"}`;
}

document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", async () => {
  const id = button.dataset.action;
  show(button.textContent.trim(), "Running…");
  const result = await post("/api/action", { id });
  show(button.textContent.trim(), formatResult(result.data));
}));

document.querySelectorAll("[data-confirm-action]").forEach(button => button.addEventListener("click", async () => {
  if (!confirm(`Deploy ${button.textContent.trim()}?`)) return;
  const id = button.dataset.confirmAction;
  show(button.textContent.trim(), "Running deployment…");
  const result = await post("/api/action", { id, confirm:true });
  show(button.textContent.trim(), formatResult(result.data));
}));

document.querySelectorAll("[data-special]").forEach(button => button.addEventListener("click", async () => {
  show(button.textContent.trim(), "Opening…");
  const result = await post("/api/special", { id:button.dataset.special });
  show(button.textContent.trim(), formatResult(result.data) || "Opened.");
}));

document.querySelectorAll("[data-start]").forEach(button => button.addEventListener("click", async () => {
  show(button.textContent.trim(), "Starting…");
  const result = await post("/api/start", { id:button.dataset.start });
  show(button.textContent.trim(), formatResult(result.data) || "Process start requested.");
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
  show(button.textContent.trim(), "Stopping…");
  const result = await post("/api/stop", { id:button.dataset.stop });
  show(button.textContent.trim(), formatResult(result.data) || "Stop requested.");
  refreshProcesses();
}));

const sections = [...document.querySelectorAll(".section")];
document.querySelectorAll(".mode-tabs button").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".mode-tabs button").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  const filter = button.dataset.filter;
  document.body.classList.toggle("filter-on", filter !== "all");
  sections.forEach(section => {
    section.style.display = filter === "all" || section.dataset.section === filter ? "" : "none";
  });
}));

async function refreshProcesses() {
  try {
    const response = await fetch("/api/processes");
    const processes = await response.json();
    const running = Object.values(processes).filter(item => item.status === "running").length;
    document.querySelector("#health").textContent = running ? `${running} process(es) running` : "ready";
  } catch {
    document.querySelector("#health").textContent = "console unavailable";
  }
}

refreshProcesses();
setInterval(refreshProcesses, 3000);

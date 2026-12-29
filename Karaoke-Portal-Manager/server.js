const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const HOST = "127.0.0.1";
const PORT = 3100;
const MANAGER_DIR = __dirname;
const ROOT_DIR = path.resolve(MANAGER_DIR, "..");
const PUBLIC_DIR = path.join(MANAGER_DIR, "public");
const processes = new Map();
const node22Prefix = "fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression; fnm use 22.24.0; ";

const psQuote = (value) => `'${String(value).replace(/'/g, "''")}'`;
const cdCommand = `Set-Location -LiteralPath ${psQuote(ROOT_DIR)}; `;

const actions = {
  "check-tools": { command: node22Prefix + "$nodeMajor=[int]((node -p \"process.versions.node.split('.')[0]\")); node --version; npm --version; firebase --version; $javaText=(java -version 2>&1 | Out-String); java -version; $javaMajor=[int]([regex]::Match($javaText,'(?:openjdk|java) version \"?(?<major>\\d+)').Groups['major'].Value); if ($javaMajor -lt 25) { Write-Host \"RECOMMENDATION: Firebase CLI 16.0.1 requires Java 25 or newer for the Firestore emulator. Installed Java major appears to be $javaMajor.\" }; gcloud --version", timeout: 120000 },
  "select-project": { command: node22Prefix + "firebase.cmd use karaoke-portal-79edb" },
  "install-app-deps": { command: node22Prefix + "npm.cmd install" },
  "install-functions-deps": { command: node22Prefix + "npm.cmd --prefix .\\functions install" },
  "lint": { command: node22Prefix + "npm.cmd run lint" },
  "build": { command: node22Prefix + "$env:NEXT_PUBLIC_APP_MODE=\"production\"; $env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS=\"false\"; npm.cmd run build", timeout: 600000 },
  "rules-dry-run": { command: node22Prefix + "firebase.cmd deploy --only firestore:rules,storage --dry-run", timeout: 300000 },
  "deploy-hosting": { command: node22Prefix + "& .\\deploy-karaoke-portal.ps1", timeout: 900000, confirmation: true },
  "deploy-rules": { command: node22Prefix + "firebase.cmd deploy --only firestore:rules,storage", timeout: 600000, confirmation: true },
  "deploy-functions": { command: node22Prefix + "$env:FUNCTIONS_DISCOVERY_TIMEOUT=\"60\"; firebase.cmd deploy --only functions", timeout: 900000, confirmation: true }
};

function sendJson(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(value));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10000) reject(new Error("Request is too large"));
    });
    req.on("end", () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch (error) { reject(error); }
    });
  });
}

function runSync(command, timeout = 300000) {
  return spawnSync("powershell.exe", ["-NoProfile", "-NoLogo", "-ExecutionPolicy", "Bypass", "-Command", cdCommand + command], {
    cwd: ROOT_DIR,
    encoding: "utf8",
    timeout,
    windowsHide: true,
    maxBuffer: 20 * 1024 * 1024
  });
}

function openItem(item) {
  const command = `Start-Process ${psQuote(item)}`;
  return runSync(command, 30000);
}

function openTerminal(command) {
  const terminalCommand = cdCommand + command;
  return runSync(`Start-Process powershell.exe -ArgumentList '-NoExit','-NoProfile','-Command',${psQuote(terminalCommand)}`, 30000);
}

function findLoggedLocalAppUrl(record) {
  if (!record || record.status !== "running") return null;
  const plainLogs = record.logs.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "");
  const match = plainLogs.match(/https?:\/\/(?:localhost|127\.0\.0\.1):\d+/i);
  return match ? match[0].replace("127.0.0.1", "localhost") : null;
}

function probeLocalPort(port) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const request = http.get(`http://127.0.0.1:${port}/login/`, { timeout: 10000 }, (response) => {
      response.resume();
      finish(response.statusCode && response.statusCode < 500 ? port : null);
    });
    request.once("timeout", () => request.destroy());
    request.once("error", () => finish(null));
  });
}

async function findRunningLocalAppUrl() {
  const appLabels = ["app-emulator", "app-mock", "app-production"];
  for (const label of appLabels) {
    const record = processes.get(label);
    const loggedUrl = findLoggedLocalAppUrl(record);
    if (loggedUrl) return `${loggedUrl}/login/`;
  }

  for (let port = 3000; port <= 3010; port += 1) {
    const foundPort = await probeLocalPort(port);
    if (foundPort) return `http://localhost:${foundPort}/login/`;
  }
  return null;
}

const processDefinitions = {
  "emulators": node22Prefix + "New-Item -ItemType Directory -Force -Path .\\emulator-data | Out-Null; $env:FUNCTIONS_DISCOVERY_TIMEOUT=\"60\"; firebase.cmd emulators:start --only auth,firestore,storage,functions --import=.\\emulator-data --export-on-exit=.\\emulator-data",
  "app-emulator": node22Prefix + "Remove-Item Env:NEXT_PUBLIC_APP_MODE -ErrorAction SilentlyContinue; Remove-Item Env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS -ErrorAction SilentlyContinue; $env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS=\"true\"; npm.cmd run dev",
};

async function waitForLocalAppUrl(label, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const record = processes.get(label);
    const loggedUrl = findLoggedLocalAppUrl(record);
    if (loggedUrl) return `${loggedUrl}/login/`;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  return null;
}

async function openOrStartLocalApp(mode) {
  const label = "app-emulator";
  if (processes.get(label)?.status === "running") {
    const url = await waitForLocalAppUrl(label, 5000);
    if (url) return url;
  }

  const result = startPersistent(label, processDefinitions[label]);
  if (!result.ok) return null;
  return waitForLocalAppUrl(label);
}

function ensureEnvironmentFile() {
  const envPath = path.join(ROOT_DIR, ".env.local");
  if (!fs.existsSync(envPath)) {
    fs.writeFileSync(envPath,
      "NEXT_PUBLIC_FIREBASE_API_KEY=\n" +
      "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=\n" +
      "NEXT_PUBLIC_FIREBASE_PROJECT_ID=\n" +
      "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=\n" +
      "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=\n" +
      "NEXT_PUBLIC_FIREBASE_APP_ID=\n", "utf8");
  }
  openItem(envPath);
  return { ok: true, stdout: "Opened .env.local", stderr: "" };
}

function startPersistent(label, command) {
  if (processes.has(label) && processes.get(label).status === "running") {
    return { ok: false, error: `${label} is already running` };
  }

  const child = spawn("powershell.exe", ["-NoProfile", "-NoLogo", "-ExecutionPolicy", "Bypass", "-Command", cdCommand + command], {
    cwd: ROOT_DIR,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  const record = { proc: child, label, status: "running", startedAt: new Date().toISOString(), logs: "" };
  processes.set(label, record);
  const append = (chunk) => {
    record.logs = (record.logs + chunk.toString()).slice(-30000);
  };
  child.stdout.on("data", append);
  child.stderr.on("data", append);
  child.on("exit", (code) => {
    record.status = "exited";
    record.exitCode = code;
  });
  child.on("error", (error) => {
    record.status = "exited";
    record.logs += `\n${error.message}`;
  });
  return { ok: true, label, status: "running" };
}

async function stopPersistent(label) {
  const record = processes.get(label);
  if (!record) return { ok: true, label, status: "stopped" };
  if (record.status !== "running") {
    processes.delete(label);
    return { ok: true, label, status: "stopped" };
  }

  if (label === "emulators") {
    let exportSucceeded = false;
    let exportError;
    const exportPath = path.join(ROOT_DIR, "emulator-data");
    try {
      const response = await fetch("http://127.0.0.1:4400/_admin/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: exportPath,
          initiatedBy: "karaoke-portal-manager",
        }),
      });
      if (!response.ok) throw new Error(`Emulator export returned HTTP ${response.status}`);
      exportSucceeded = true;
      record.logs += `\nEmulator export complete: ${exportPath}`;
    } catch (error) {
      exportError = error.message;
      record.logs += `\nEmulator export failed: ${error.message}`;
    }

    const pid = record.proc.pid;
    const script =
      `$root=[int]${pid}; $ids=@($root); for($i=0;$i -lt $ids.Count;$i++){` +
      `Get-CimInstance Win32_Process -Filter ('ParentProcessId = {0}' -f $ids[$i]) -ErrorAction SilentlyContinue | ForEach-Object { $ids += [int]$_.ProcessId } };` +
      `$ids | Sort-Object -Unique -Descending | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }`;
    runSync(script, 30000);
    record.status = "stopping";
    setTimeout(() => {
      if (processes.get(label) === record) processes.delete(label);
    }, 1500);
    return {
      ok: exportSucceeded,
      label,
      status: "stopping",
      export: {
        ok: exportSucceeded,
        path: exportPath,
        message: exportSucceeded
          ? `Emulator data exported successfully to ${exportPath}`
          : `Emulator data export failed: ${exportError || "Unknown export error"}`,
      },
      error: exportSucceeded ? undefined : "Emulator data export failed",
    };
  }

  const pid = record.proc.pid;
  const script =
    `$root=[int]${pid}; $ids=@($root); for($i=0;$i -lt $ids.Count;$i++){` +
    `Get-CimInstance Win32_Process -Filter ('ParentProcessId = {0}' -f $ids[$i]) -ErrorAction SilentlyContinue | ForEach-Object { $ids += [int]$_.ProcessId } };` +
    `$ids | Sort-Object -Unique -Descending | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }`;
  runSync(script, 30000);
  record.status = "stopping";
  setTimeout(() => {
    if (processes.get(label) === record) processes.delete(label);
  }, 1500);
  return { ok: true, label, status: "stopping" };
}

function processSnapshot() {
  const result = {};
  for (const [label, record] of processes) {
    result[label] = { status: record.status, startedAt: record.startedAt, exitCode: record.exitCode ?? null, logs: record.logs };
  }
  return result;
}

function contentType(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".js")) return "application/javascript; charset=utf-8";
  return "application/octet-stream";
}

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url, `http://${req.headers.host}`);

  if (parsed.pathname === "/api/processes") {
    sendJson(res, 200, processSnapshot());
    return;
  }

  if (parsed.pathname === "/api/action" && req.method === "POST") {
    try {
      const body = await readBody(req);
      const id = body.id;
      if (!Object.prototype.hasOwnProperty.call(actions, id)) {
        sendJson(res, 400, { ok: false, error: "Unknown action" });
        return;
      }
      const action = actions[id];
      if (action.confirmation && body.confirm !== true) {
        sendJson(res, 409, { ok: false, error: "Confirmation required" });
        return;
      }
      const result = runSync(action.command, action.timeout);
      sendJson(res, 200, {
        ok: result.status === 0,
        exitCode: result.status,
        stdout: result.stdout || "",
        stderr: result.stderr || ""
      });
    } catch (error) {
      sendJson(res, 400, { ok: false, error: error.message });
    }
    return;
  }

  if (parsed.pathname === "/api/special" && req.method === "POST") {
    try {
      const body = await readBody(req);
      let result;
      if (body.id === "firebase-login") result = openTerminal("firebase login");
      else if (body.id === "open-env") result = ensureEnvironmentFile();
      else if (body.id === "open-firebase-console") result = openItem("https://console.firebase.google.com/project/karaoke-portal-79edb");
      else if (body.id === "open-google-console") result = openItem("https://console.cloud.google.com/home/dashboard?project=karaoke-portal-79edb");
      else if (body.id === "open-firebase-auth") result = openItem("https://console.firebase.google.com/project/karaoke-portal-79edb/authentication/users");
      else if (body.id === "open-firebase-firestore") result = openItem("https://console.firebase.google.com/project/karaoke-portal-79edb/firestore");
      else if (body.id === "open-firebase-storage") result = openItem("https://console.firebase.google.com/project/karaoke-portal-79edb/storage");
      else if (body.id === "open-firebase-hosting") result = openItem("https://console.firebase.google.com/project/karaoke-portal-79edb/hosting");
      else if (body.id === "open-firestore-rules") result = openItem("https://console.firebase.google.com/project/karaoke-portal-79edb/firestore/rules");
      else if (body.id === "open-storage-rules") result = openItem("https://console.firebase.google.com/project/karaoke-portal-79edb/storage/rules");
      else if (body.id === "open-hosting") result = openItem("https://karaoke-portal-79edb.web.app");
      else if (body.id === "open-emulator-ui") result = openItem("http://127.0.0.1:4000");
      else if (body.id === "open-local-app") {
        const appUrl = await openOrStartLocalApp(body.mode);
        if (!appUrl) {
          sendJson(res, 409, { ok: false, error: "The local app did not become reachable within 60 seconds. Check the process output/log for startup errors." });
          return;
        }
        result = openItem(appUrl);
        sendJson(res, 200, { ok: result.status === 0 || result.status === undefined, stdout: `Opened ${appUrl}`, stderr: result.stderr || "" });
        return;
      }
      else {
        sendJson(res, 400, { ok: false, error: "Unknown special action" });
        return;
      }
      sendJson(res, 200, { ok: result.status === 0 || result.status === undefined, stdout: result.stdout || "", stderr: result.stderr || "" });
    } catch (error) {
      sendJson(res, 400, { ok: false, error: error.message });
    }
    return;
  }

  if (parsed.pathname === "/api/start" && req.method === "POST") {
    try {
      const body = await readBody(req);
      if (!processDefinitions[body.id]) {
        sendJson(res, 400, { ok: false, error: "Unknown process" });
        return;
      }
      sendJson(res, 200, startPersistent(body.id, processDefinitions[body.id]));
    } catch (error) {
      sendJson(res, 400, { ok: false, error: error.message });
    }
    return;
  }

  if (parsed.pathname === "/api/stop" && req.method === "POST") {
    try {
      const body = await readBody(req);
      if (body.id === "app") {
        const results = await Promise.all(["app-emulator"].map(stopPersistent));
        sendJson(res, 200, { ok: true, results });
      } else {
        sendJson(res, 200, await stopPersistent(body.id));
      }
    } catch (error) {
      sendJson(res, 400, { ok: false, error: error.message });
    }
    return;
  }

  let filePath = parsed.pathname === "/" ? path.join(PUBLIC_DIR, "index.html") : path.join(PUBLIC_DIR, parsed.pathname.slice(1));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { ok: false, error: "Forbidden" });
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": contentType(filePath), "Cache-Control": "no-store" });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Karaoke Portal Manager: http://${HOST}:${PORT}`);
});

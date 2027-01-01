import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const origin = "http://127.0.0.1:5080";
const groups = new Set();

// Both dotnet watch and npm spawn children. Stop their whole process groups.
function signalGroups(signal) {
  for (const pid of groups) {
    try {
      process.kill(-pid, signal);
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
  }
}

let stopping = false;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  signalGroups("SIGTERM");
  // Some SDK versions keep watching even after the API shuts down.
  await delay(1000);
  signalGroups("SIGKILL");
  process.exit(code);
}

process.on("SIGINT", () => stop(130));
process.on("SIGTERM", () => stop(143));

function start(command, args) {
  const child = spawn(command, args, {
    detached: true,
    env: { ...process.env, DOTNET_WATCH_SUPPRESS_BROWSER_REFRESH: "1" },
    stdio: ["ignore", "inherit", "inherit"],
  });
  if (child.pid) groups.add(child.pid);
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => stop(code ?? 1));
}

async function health() {
  try {
    return await fetch(origin + "/health", {
      method: "GET",
      signal: AbortSignal.timeout(1000),
    });
  } catch {
    return null;
  }
}

if (await health()) {
  console.error("Port 5080 is in use. Stop the other API before starting ./dev.sh.");
  process.exit(1);
}

start("dotnet", ["watch", "--project", "backend/Api", "--non-interactive", "--", "--urls", origin]);
// Let the first build finish before the browser requests an experiment.
while (!(await health())?.ok) await delay(500);
start("npm", ["--prefix", "frontend", "run", "dev"]);

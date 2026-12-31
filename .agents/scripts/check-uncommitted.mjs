import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const IGNORED_UNTRACKED_PREFIXES = ["Agro_setu_Documentation/"];

export function parseGitStatusPaths(porcelainOutput) {
  const paths = [];
  for (const rawLine of String(porcelainOutput || "").split(/\r?\n/)) {
    if (!rawLine || rawLine.length < 4) continue;
    const statusCode = rawLine.slice(0, 2);
    let filePath = rawLine.slice(3).trim();
    if (filePath.includes(" -> ")) {
      filePath = filePath.split(" -> ").pop().trim();
    }
    filePath = filePath.replace(/^"|"$/g, "").replace(/\\/g, "/");
    if (
      statusCode === "??" &&
      IGNORED_UNTRACKED_PREFIXES.some((prefix) => filePath.startsWith(prefix))
    ) {
      continue;
    }
    if (filePath) {
      paths.push(filePath);
    }
  }
  return paths;
}

export function evaluateStopDecision(payload, porcelainOutput) {
  if (!payload || typeof payload !== "object") {
    return {};
  }

  // Fire at most once per completed turn so the Stop hook never loops infinitely
  if (
    payload.continuationActive === true ||
    payload.terminationReason !== "NO_TOOL_CALL" ||
    payload.fullyIdle === false
  ) {
    return {};
  }

  const pendingPaths = parseGitStatusPaths(porcelainOutput);
  if (pendingPaths.length === 0) {
    return {};
  }

  const preview = pendingPaths.slice(0, 8).join(", ");
  const extra =
    pendingPaths.length > 8 ? ` (+${pendingPaths.length - 8} more)` : "";

  return {
    decision: "continue",
    reason: `Uncommitted workspace changes remain (${preview}${extra}). If those edits belong to your completed work in this turn, stage only the task files and create a local git commit (do not commit secrets or unrelated directories, and do not push unless requested).`,
  };
}

export function runStopHookForRepo(payload, repoDir) {
  if (
    !payload ||
    typeof payload !== "object" ||
    payload.continuationActive === true ||
    payload.terminationReason !== "NO_TOOL_CALL" ||
    payload.fullyIdle === false
  ) {
    return {};
  }

  let statusOut = "";
  try {
    statusOut = execFileSync(
      "git",
      ["-C", repoDir, "status", "--porcelain", "-uall"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
    );
  } catch {
    return {};
  }

  return evaluateStopDecision(payload, statusOut);
}

function isDirectCliExecution() {
  const entry = process.argv[1] ? path.resolve(process.argv[1]) : "";
  const self = path.resolve(fileURLToPath(import.meta.url));
  return entry !== "" && entry.toLowerCase() === self.toLowerCase();
}

if (isDirectCliExecution()) {
  try {
    const rawStdin = fs.readFileSync(0, "utf8").trim();
    const payload = rawStdin ? JSON.parse(rawStdin) : {};
    const repoDir =
      typeof payload.cwd === "string" && payload.cwd.trim()
        ? payload.cwd.trim()
        : process.cwd();
    const result = runStopHookForRepo(payload, repoDir);
    process.stdout.write(JSON.stringify(result));
  } catch {
    process.stdout.write("{}");
  }
}

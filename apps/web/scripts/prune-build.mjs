import fs from "node:fs";
import path from "node:path";

const nextDir = path.resolve(process.cwd(), ".next");

if (!fs.existsSync(nextDir)) {
  process.exit(0);
}

// Remove build-only caches and traces that are never needed by `next start`
for (const rel of ["cache", "trace"]) {
  fs.rmSync(path.join(nextDir, rel), { recursive: true, force: true });
}

// Strip any generated source map files from the production output
function removeSourceMaps(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removeSourceMaps(fullPath);
    } else if (entry.name.endsWith(".map")) {
      fs.rmSync(fullPath, { force: true });
    }
  }
}

removeSourceMaps(nextDir);

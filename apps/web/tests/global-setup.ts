import { execFileSync } from "node:child_process";
import path from "node:path";

export default function setup(): void {
  execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "pyq-db.mjs"), "ensure"], {
    stdio: "inherit",
  });
}

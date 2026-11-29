import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.NODE_ENV = "production";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webDir = path.join(__dirname, "apps", "web");

const parsedPort = Number.parseInt(process.env.PORT ?? "3000", 10);
const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
const hostname = "0.0.0.0";

const webRequire = createRequire(path.join(webDir, "package.json"));
const { nextStart } = webRequire("next/dist/cli/next-start");

await nextStart({ hostname, port }, webDir);

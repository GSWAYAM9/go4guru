#!/usr/bin/env node
/**
 * The PYQ question bank (data/pyq_master.db, ~90 MB) is stored in git compressed as
 * data/pyq_master.db.br (~13 MB) to stay well under GitHub's 100 MB file limit.
 *
 *   node scripts/pyq-db.mjs ensure  - unpack the .br when the .db is missing or older (build/dev/test)
 *   node scripts/pyq-db.mjs pack    - re-compress after changing the .db (run after imports)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const db = path.join(dataDir, "pyq_master.db");
const packed = `${db}.br`;
const mode = process.argv[2] ?? "ensure";

if (mode === "pack") {
  const out = zlib.brotliCompressSync(fs.readFileSync(db), {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 9,
      [zlib.constants.BROTLI_PARAM_LGWIN]: 24,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: fs.statSync(db).size,
    },
  });
  fs.writeFileSync(packed, out);
  console.log(`[pyq-db] packed ${(out.length / 1048576).toFixed(1)} MB -> ${path.basename(packed)}`);
} else if (mode === "ensure") {
  if (!fs.existsSync(packed)) {
    console.log("[pyq-db] no packed database found; leaving data/ as is");
  } else if (!fs.existsSync(db) || fs.statSync(db).mtimeMs < fs.statSync(packed).mtimeMs) {
    const tmp = `${db}.tmp`;
    fs.writeFileSync(tmp, zlib.brotliDecompressSync(fs.readFileSync(packed)));
    fs.renameSync(tmp, db);
    console.log(`[pyq-db] unpacked ${(fs.statSync(db).size / 1048576).toFixed(1)} MB database`);
  }
} else {
  console.error(`usage: node scripts/pyq-db.mjs ensure|pack (got "${mode}")`);
  process.exit(2);
}

import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "www");

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

fs.copyFileSync(path.join(root, "index.html"), path.join(outDir, "index.html"));
fs.cpSync(path.join(root, "css"), path.join(outDir, "css"), { recursive: true });
fs.cpSync(path.join(root, "js"), path.join(outDir, "js"), { recursive: true });

console.log("Synced index.html, css/, and js/ to www/");

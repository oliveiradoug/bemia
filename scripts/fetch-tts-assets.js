import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const root = process.cwd();
const assets = path.join(root, "public", "assets");
await mkdir(assets, { recursive: true });

const files = [
  ["onnx/model.onnx", "model.onnx", "https://huggingface.co/brenorb/tiny-broca/resolve/main/onnx/model.onnx"],
  ["config.json", "config.json", "https://huggingface.co/brenorb/tiny-broca/resolve/main/config.json"],
  ["text.py", "text.py", "https://raw.githubusercontent.com/brenorb/tiny-broca/main/src/tiny_broca/text.py"],
  ["LICENSE", "LICENSE-tiny-broca.txt", "https://raw.githubusercontent.com/brenorb/tiny-broca/main/LICENSE"]
];

const contents = [];
for (const [label, filename, url] of files) {
  const destination = path.join(assets, filename);
  let existing = false;
  try {
    const info = await stat(destination);
    existing = filename === "model.onnx" ? info.size > 1_000_000 : info.size > 100;
  } catch {}
  if (existing) {
    contents.push(await readFile(destination));
    continue;
  }
  console.log(`Baixando recurso de voz: ${label}`);
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error(`Falha ao baixar ${label}: HTTP ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || (filename === "model.onnx" && buffer.length < 1_000_000)) {
    throw new Error(`Arquivo recebido incompleto: ${label}`);
  }
  await writeFile(destination, buffer);
  contents.push(buffer);
}

const hash = createHash("sha256");
for (const content of contents.slice(0, 3)) hash.update(content);
await writeFile(path.join(assets, "version.txt"), hash.digest("hex").slice(0, 16));
console.log("Recursos de narração prontos.");

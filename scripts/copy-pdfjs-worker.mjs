import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(rootDir, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
const publicDir = join(rootDir, "public");
const target = join(publicDir, "pdf.worker.min.mjs");

if (!existsSync(source)) {
  console.warn("未找到 pdfjs worker 文件，跳过复制：", source);
  process.exit(0);
}

mkdirSync(publicDir, { recursive: true });
copyFileSync(source, target);
console.log("已复制 pdfjs worker 到 public/pdf.worker.min.mjs");

import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { patchElectronBuilder } from "./patch-electron-builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const desktopDir = path.resolve(__dirname, "..");
const repoRoot = path.resolve(desktopDir, "..");
const webDir = path.join(repoRoot, "web");
const logoSrc = path.join(webDir, "public", "logo.png");
const buildResDir = path.join(desktopDir, "build");
const rendererDir = path.join(desktopDir, "renderer");
const iconIcoPath = path.join(buildResDir, "icon.ico");
const iconPngPath = path.join(buildResDir, "icon.png");

const API_URL = process.env.HOMICHAT_API_URL || "https://iqchat-backend.onrender.com";
const ICO_SIZES = [256, 128, 64, 48, 32, 16];

if (!fs.existsSync(logoSrc)) {
  throw new Error(`Logo introuvable : ${logoSrc}`);
}

fs.mkdirSync(buildResDir, { recursive: true });

/**
 * Packs an array of { size, pngBuffer } entries into a valid Windows Vista/10/11 .ico binary.
 */
function buildIcoBuffer(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type 1 = ICO
  header.writeUInt16LE(entries.length, 4);

  const dirSize = entries.length * 16;
  let dataOffset = 6 + dirSize;
  const dirBuffers = [];
  const imgBuffers = [];

  for (const { size, pngBuffer } of entries) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // Palette
    entry.writeUInt8(0, 3); // Reserved
    entry.writeUInt16LE(1, 4); // Color planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(pngBuffer.length, 8);
    entry.writeUInt32LE(dataOffset, 12);

    dirBuffers.push(entry);
    imgBuffers.push(pngBuffer);
    dataOffset += pngBuffer.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...imgBuffers]);
}

function tryGenerateIconsWithPython() {
  const pythonCandidates = [
    process.env.PYTHON,
    "C:\\Users\\djeut\\AppData\\Local\\Programs\\Python\\Python311\\python.exe",
    "python",
    "python3",
  ].filter(Boolean);

  const pyScript = `
import sys
from PIL import Image, ImageDraw

src, out_png, out_ico = sys.argv[1], sys.argv[2], sys.argv[3]
img = Image.open(src).convert("RGBA")

def make_rounded(im, size):
    resized = im.resize((size, size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    radius = max(2, int(size * 0.20))
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(resized, (0, 0), mask)
    return out

icon_512 = make_rounded(img, 512)
icon_512.save(out_png, format="PNG")
icon_256 = make_rounded(img, 256)
icon_256.save(out_ico, format="ICO", sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)])
`;

  for (const pyBin of pythonCandidates) {
    try {
      const res = spawnSync(pyBin, ["-c", pyScript, logoSrc, iconPngPath, iconIcoPath], {
        stdio: "pipe",
      });
      if (res.status === 0 && fs.existsSync(iconIcoPath) && fs.statSync(iconIcoPath).size > 1024) {
        console.log(`[HomiChat Desktop] Icône Windows .ico générée avec Python/Pillow (${pyBin}).`);
        return true;
      }
    } catch {
      // Try next candidate
    }
  }
  return false;
}

function tryGenerateIconsWithPowerShell() {
  if (process.platform !== "win32") return false;

  const tmpDir = path.join(buildResDir, ".tmp-icons");
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const psScript = `
Add-Type -AssemblyName System.Drawing
$srcPath = $args[0]
$outPng512 = $args[1]
$tmpDir = $args[2]

$srcImg = [System.Drawing.Image]::FromFile($srcPath)
try {
  $sizes = @(512, 256, 128, 64, 48, 32, 16)
  foreach ($sz in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($sz, $sz)
    $bmp.SetResolution(96, 96)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.DrawImage($srcImg, 0, 0, $sz, $sz)
    $g.Dispose()
    if ($sz -eq 512) {
      $bmp.Save($outPng512, [System.Drawing.Imaging.ImageFormat]::Png)
    } else {
      $target = Join-Path $tmpDir ("icon_" + $sz + ".png")
      $bmp.Save($target, [System.Drawing.Imaging.ImageFormat]::Png)
    }
    $bmp.Dispose()
  }
} finally {
  $srcImg.Dispose()
}
`;

  try {
    execFileSync(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", psScript, logoSrc, iconPngPath, tmpDir],
      { stdio: "inherit" }
    );

    const entries = ICO_SIZES.map((size) => ({
      size,
      pngBuffer: fs.readFileSync(path.join(tmpDir, `icon_${size}.png`)),
    }));
    fs.writeFileSync(iconIcoPath, buildIcoBuffer(entries));
    fs.rmSync(tmpDir, { recursive: true, force: true });
    console.log("[HomiChat Desktop] Icône Windows .ico multi-résolution générée via System.Drawing.");
    return true;
  } catch (err) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    console.warn("[HomiChat Desktop] Échec System.Drawing :", err?.message);
    return false;
  }
}

console.log("1/3 — Génération des icônes Windows HomiChat (.ico & .png)...");
if (!tryGenerateIconsWithPython() && !tryGenerateIconsWithPowerShell()) {
  throw new Error("Impossible de générer build/icon.ico depuis web/public/logo.png.");
}

console.log(`2/3 — Compilation de l'interface HomiChat Web (API: ${API_URL})...`);
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

if (!fs.existsSync(path.join(webDir, "node_modules"))) {
  console.log("[HomiChat Desktop] Installation des dépendances de web/...");
  const installRes = spawnSync(npmCmd, ["install"], {
    cwd: webDir,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (installRes.status !== 0) {
    throw new Error("Échec de npm install dans web/.");
  }
}

const buildEnv = {
  ...process.env,
  NODE_ENV: "production",
  NEXT_OUTPUT_EXPORT: "true",
  NEXT_PUBLIC_API_URL: API_URL,
};

const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
const webBuildRes = spawnSync(npxCmd, ["next", "build", "--webpack"], {
  cwd: webDir,
  env: buildEnv,
  stdio: "inherit",
  shell: process.platform === "win32",
});

if (webBuildRes.status !== 0) {
  throw new Error("Échec de la compilation statique Next.js (web/).");
}

const webOutDir = path.join(webDir, "out");
if (!fs.existsSync(path.join(webOutDir, "index.html"))) {
  throw new Error(`Export statique introuvable dans ${webOutDir}`);
}

console.log("3/3 — Copie du rendu statique dans desktop/renderer/...");
fs.rmSync(rendererDir, { recursive: true, force: true });
fs.cpSync(webOutDir, rendererDir, { recursive: true });
patchElectronBuilder();
console.log("[HomiChat Desktop] Préparation terminée avec succès !");

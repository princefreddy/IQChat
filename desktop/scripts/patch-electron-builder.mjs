import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const desktopDir = path.resolve(__dirname, "..");

export function patchElectronBuilder() {
  const nsisDir = path.join(
    desktopDir,
    "node_modules",
    "app-builder-lib",
    "out",
    "targets",
    "nsis"
  );
  const nsisTargetPath = path.join(nsisDir, "NsisTarget.js");
  const nsisUtilPath = path.join(nsisDir, "nsisUtil.js");

  if (!fs.existsSync(nsisTargetPath) || !fs.existsSync(nsisUtilPath)) {
    return;
  }

  // 1. Patch nsisUtil.js: support all non-empty PE sections and write uninstaller atomically in one Buffer
  let utilSrc = fs.readFileSync(nsisUtilPath, "utf8");
  if (!utilSrc.includes("HOMICHAT_ATOMIC_UNINSTALLER_WRITE")) {
    utilSrc = utilSrc.replace(
      /default:\s*\{\s*if\s*\(rawPointer !== 0 && rawSize !== 0\)\s*\{\s*throw new Error\("Unsupported section '" \+ name \+ "'\."\);\s*\}\s*break;\s*\}/,
      `default: {\n                    if (rawPointer !== 0 && rawSize !== 0) {\n                        nsisOffset = Math.max(rawPointer + rawSize, nsisOffset);\n                    }\n                    break;\n                }`
    );

    utilSrc = utilSrc.replace(
      /await fs\.writeFile\(uninstallerPath,\s*executable\);\s*await fs\.appendFile\(uninstallerPath,\s*innerBuffer\);/,
      `// HOMICHAT_ATOMIC_UNINSTALLER_WRITE\n        await fs.writeFile(uninstallerPath, Buffer.concat([executable, innerBuffer]));`
    );

    fs.writeFileSync(nsisUtilPath, utilSrc, "utf8");
    console.log("[HomiChat Desktop] Patch NSIS nsisUtil.js appliqué.");
  }

  // 2. Patch NsisTarget.js: extract NSIS uninstaller in pure Node.js instead of spawning unsigned stub .exe
  let targetSrc = fs.readFileSync(nsisTargetPath, "utf8");
  if (!targetSrc.includes("HOMICHAT_NSIS_UNINSTALLER_PATCH")) {
    targetSrc = targetSrc.replace(
      `(0, fs_extra_1.unlink)(defines.UNINSTALLER_OUT_FILE)])`,
      `(0, fs_extra_1.unlink)(defines.UNINSTALLER_OUT_FILE).catch(() => {})])`
    );

    const execBlockRegex =
      /if\s*\(\(0,\s*macosVersion_1\.isMacOsCatalina\)\(\)\)\s*\{[\s\S]*?else\s*\{\s*await\s*\(0,\s*wine_1\.execWine\)\(installerPath,\s*null,\s*\[\],\s*\{\s*env:\s*\{\s*__COMPAT_LAYER:\s*"RunAsInvoker"\s*\}\s*\}\);\s*\}/;

    const replacementBlock = `// HOMICHAT_NSIS_UNINSTALLER_PATCH: Pure Node.js PE/NSIS extraction avoids Windows Defender / Smart App Control spawn UNKNOWN
        await ensureNotBusy(installerPath);
        let extracted = false;
        let lastExtractErr = null;
        for (let attempt = 0; attempt < 6 && !extracted; attempt++) {
            try {
                if (attempt > 0) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                    await ensureNotBusy(installerPath);
                }
                await nsisUtil_1.UninstallerReader.exec(installerPath, uninstallerPath);
                extracted = true;
            }
            catch (err) {
                lastExtractErr = err;
            }
        }
        if (!extracted) {
            builder_util_1.log.warn({ message: lastExtractErr && lastExtractErr.message }, "UninstallerReader failed, falling back to execWine with full process.env");
            await (0, wine_1.execWine)(installerPath, null, [], {
                env: { ...process.env, __COMPAT_LAYER: "RunAsInvoker" },
            });
        }
        await ensureNotBusy(uninstallerPath);`;

    if (execBlockRegex.test(targetSrc)) {
      targetSrc = targetSrc.replace(execBlockRegex, replacementBlock);
      fs.writeFileSync(nsisTargetPath, targetSrc, "utf8");
      console.log("[HomiChat Desktop] Patch NSIS NsisTarget.js appliqué (anti-spawn UNKNOWN).");
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  patchElectronBuilder();
}

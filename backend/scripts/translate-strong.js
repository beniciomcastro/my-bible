import dotenv from "dotenv";
import { readJson, sleep, parseArgs, projectPath } from "./helpers.js";
import { readGeneratedStrong, saveGeneratedStrong } from "../services/generatedStore.js";
import { translateStrongEntry, entryHasEnglish } from "../services/gemini.js";

dotenv.config();

const args = parseArgs();
const delay = Number(args.delay || process.env.GEMINI_DELAY_MS || 15000);
const onlyCode = args.code ? String(args.code).toUpperCase() : null;
const limit = args.limit ? Number(args.limit) : Infinity;
const force = Boolean(args.force);

function validateStrong(entry, translated) {
  if (!translated?.codigo || !translated?.glossario || !translated?.definicao_curta) throw new Error("Verbete traduzido incompleto.");
  if (String(translated.codigo).toUpperCase() !== String(entry.code).toUpperCase()) throw new Error("Código Strong alterado.");
  if (entryHasEnglish(translated)) throw new Error("Resposta ainda contém inglês misturado.");
}

async function main() {
  const all = readJson(projectPath("data", "strong.json"));
  let done = 0;
  let skipped = 0;

  for (const entry of all) {
    const code = String(entry.code || "").toUpperCase();
    if (!code) continue;
    if (onlyCode && code !== onlyCode) continue;
    if (done >= limit) break;

    if (!force && readGeneratedStrong(code)) {
      skipped += 1;
      console.log(`PULOU ${code} - já existe`);
      continue;
    }

    console.log(`Traduzindo Strong ${code}...`);
    try {
      const translated = await translateStrongEntry(entry);
      validateStrong(entry, translated);
      saveGeneratedStrong(code, { ...translated, translatedAt: new Date().toISOString() });
      done += 1;
      console.log(`OK ${code}`);
    } catch (error) {
      console.error(`ERRO ${code}: ${error.message}`);
    }

    if (done < limit) await sleep(delay);
  }

  console.log(`Concluído. Gerados: ${done}. Pulados: ${skipped}.`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});

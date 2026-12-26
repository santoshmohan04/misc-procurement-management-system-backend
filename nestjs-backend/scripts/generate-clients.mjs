import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

async function main() {
  const specPath = resolve(process.cwd(), "openapi.json");
  const outDir = resolve(process.cwd(), "generated");
  const outPath = resolve(outDir, "api-types.ts");

  const raw = await readFile(specPath, "utf8");
  const spec = JSON.parse(raw);

  const pathEntries = Object.entries(spec.paths ?? {}).map(
    ([path, methods]) => {
      const methodNames = Object.keys(methods ?? {})
        .map((m) => `${m}: { responses: { 200: unknown } }`)
        .join("; ");
      return `  "${path}": { ${methodNames} };`;
    },
  );

  const schemaEntries = Object.keys(spec.components?.schemas ?? {}).map(
    (name) => `    "${name}": Record<string, unknown>;`,
  );

  const output = `/* Auto-generated from openapi.json — do not edit manually */
export interface paths {
${pathEntries.join("\n")}
}

export interface components {
  schemas: {
${schemaEntries.join("\n")}
  };
}
`;

  await mkdir(outDir, { recursive: true });
  await writeFile(outPath, output, "utf8");
  // eslint-disable-next-line no-console
  console.log(`Generated ${outPath} (${pathEntries.length} paths).`);
}

await main();

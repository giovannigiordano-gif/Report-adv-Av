import { writeFileSync, mkdirSync } from "node:fs";
import { colors, radius, kebab } from "../src/design/tokens";
mkdirSync("src/styles", { recursive: true });
const lines = [
  "/* GENERATO da scripts/gen-tokens.ts a partire da src/design/tokens.ts — NON modificare a mano */",
  ":root {",
  ...Object.entries(colors).map(([k, v]) => `  --av-${kebab(k)}: ${v};`),
  ...Object.entries(radius).map(([k, v]) => `  --av-radius-${k}: ${v}px;`),
  "}",
  "",
];
writeFileSync("src/styles/tokens.css", lines.join("\n"));
console.log("tokens.css generato");

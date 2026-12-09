import path from "node:path";
import { Font } from "@react-pdf/renderer";

let done = false;
export function registerPdfFonts() {
  if (done) return;
  done = true;
  const dir = path.join(process.cwd(), "assets", "fonts");
  Font.register({ family: "Nudge", src: path.join(dir, "Nudge.ttf") });
  Font.register({
    family: "Inter",
    fonts: [400, 500, 600, 700, 800].map((w) => ({ src: path.join(dir, `Inter-${w}.ttf`), fontWeight: w as 400 })),
  });
  Font.registerHyphenationCallback((w) => [w]); // niente sillabazione: i nomi vanno a capo sugli spazi
}

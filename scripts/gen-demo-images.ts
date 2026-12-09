import sharp from "sharp";
const items: [string, string, string, string][] = [
  ["ad-1", "SALDI", "Fino al -40%", "#013570"],
  ["ad-2", "NEW IN", "Nuova collezione", "#1D39BB"],
  ["ad-3", "CATALOGO", "I tuoi preferiti", "#2FA2F8"],
  ["ad-4", "BEST SELLER", "Top della settimana", "#0D0D0D"],
  ["ad-5", "SCOPRI", "Vieni in negozio", "#66AEFA"],
];
async function main() {
for (const [id, t1, t2, c] of items) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="#012250"/></linearGradient></defs>
  <rect width="480" height="480" fill="url(#g)"/>
  <circle cx="390" cy="90" r="120" fill="#EEC12B" opacity="0.9"/>
  <path d="M170 380 L210 180 Q240 150 270 180 L310 380 Z" fill="#EFECE7" opacity="0.92"/>
  <text x="32" y="380" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="52" fill="#FFFFFF">${t1}</text>
  <text x="34" y="420" font-family="Helvetica, Arial, sans-serif" font-size="26" fill="#EFECE7">${t2}</text></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(`public/demo/${id}.png`);
}
console.log("ok");
}
main();

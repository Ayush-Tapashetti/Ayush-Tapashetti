import { C } from "./theme";

type Draw = (w: number, h: number) => string;
const v3 = (a: string, b: string, c: string): Draw => (w, h) =>
  `<rect width="${w / 3}" height="${h}" fill="${a}"/><rect x="${w / 3}" width="${w / 3}" height="${h}" fill="${b}"/><rect x="${(2 * w) / 3}" width="${w / 3}" height="${h}" fill="${c}"/>`;
const h3 = (a: string, b: string, c: string): Draw => (w, h) =>
  `<rect width="${w}" height="${h / 3}" fill="${a}"/><rect y="${h / 3}" width="${w}" height="${h / 3}" fill="${b}"/><rect y="${(2 * h) / 3}" width="${w}" height="${h / 3}" fill="${c}"/>`;

const FLAGS: Record<string, Draw> = {
  IN: (w, h) => `${h3("#FF9933", "#FFFFFF", "#138808")(w, h)}<circle cx="${w / 2}" cy="${h / 2}" r="${h * 0.14}" fill="none" stroke="#000080" stroke-width="1"/>`,
  FR: v3("#0055A4", "#FFFFFF", "#EF4135"),
  IT: v3("#009246", "#FFFFFF", "#CE2B37"),
  DE: h3("#000000", "#DD0000", "#FFCE00"),
  NL: h3("#AE1C28", "#FFFFFF", "#21468B"),
  AR: (w, h) => `${h3("#74ACDF", "#FFFFFF", "#74ACDF")(w, h)}<circle cx="${w / 2}" cy="${h / 2}" r="${h * 0.1}" fill="#F6B40E"/>`,
  JP: (w, h) => `<rect width="${w}" height="${h}" fill="#FFFFFF"/><circle cx="${w / 2}" cy="${h / 2}" r="${h * 0.3}" fill="#BC002D"/>`,
  ES: (w, h) => `<rect width="${w}" height="${h}" fill="#AA151B"/><rect y="${h * 0.25}" width="${w}" height="${h * 0.5}" fill="#F1BF00"/>`,
  PT: (w, h) => `<rect width="${w}" height="${h}" fill="#FF0000"/><rect width="${w * 0.4}" height="${h}" fill="#006600"/><circle cx="${w * 0.4}" cy="${h / 2}" r="${h * 0.17}" fill="#FFE000"/>`,
  BR: (w, h) => `<rect width="${w}" height="${h}" fill="#009C3B"/><polygon points="${w / 2},${h * 0.12} ${w * 0.9},${h / 2} ${w / 2},${h * 0.88} ${w * 0.1},${h / 2}" fill="#FFDF00"/><circle cx="${w / 2}" cy="${h / 2}" r="${h * 0.22}" fill="#002776"/>`,
  CA: (w, h) => `<rect width="${w}" height="${h}" fill="#FFFFFF"/><rect width="${w / 4}" height="${h}" fill="#D52B1E"/><rect x="${(3 * w) / 4}" width="${w / 4}" height="${h}" fill="#D52B1E"/><circle cx="${w / 2}" cy="${h / 2}" r="${h * 0.16}" fill="#D52B1E"/>`,
  ENG: (w, h) => `<rect width="${w}" height="${h}" fill="#FFFFFF"/><rect x="${w * 0.43}" width="${w * 0.14}" height="${h}" fill="#CE1124"/><rect y="${h * 0.4}" width="${w}" height="${h * 0.2}" fill="#CE1124"/>`,
  US: (w, h) => {
    const stripes = Array.from({ length: 7 }, (_, i) => `<rect y="${(i * 2 * h) / 13}" width="${w}" height="${h / 13}" fill="#B22234"/>`).join("");
    return `<rect width="${w}" height="${h}" fill="#FFFFFF"/>${stripes}<rect width="${w * 0.45}" height="${(7 * h) / 13}" fill="#3C3B6E"/>`;
  },
};
FLAGS.GB = FLAGS.ENG!;

export function flag(code: string, x: number, y: number, w = 30, h = 20): string {
  const draw = FLAGS[code.toUpperCase()];
  const body = draw
    ? draw(w, h)
    : `<rect width="${w}" height="${h}" fill="${C.surface1}"/><text x="${w / 2}" y="${h * 0.72}" text-anchor="middle" font-size="${h * 0.5}" font-weight="700" fill="#fff">${code.slice(0, 3).toUpperCase()}</text>`;
  return `<g transform="translate(${x} ${y})">${body}<rect width="${w}" height="${h}" fill="none" stroke="#000" stroke-opacity=".35"/></g>`;
}

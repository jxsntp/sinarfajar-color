import { paletteVersion, swatchesFor } from "../color-analysis/swatches";

const families: Record<string, string> = {
  red: "merah", yellow: "kuning", green: "hijau", blue: "biru", violet: "ungu", neutral: "netral",
};
const names = new Map((swatchesFor(paletteVersion) ?? []).map((swatch) => [swatch.label.en.toLowerCase(), swatch.label.id]));
const shadeName = (name: string) => names.get(name) ?? name;

export function stylingReason(reason: string, locale: string) {
  if (locale === "en-US") return reason;
  const phrases: [RegExp, string][] = [
    [
      /Selected for your (.+?) style preference\./g,
      "Sesuai dengan preferensi gaya $1 Anda.",
    ],
    [/Selected for your (.+?) occasion\./g, "Pilihan untuk acara $1 Anda."],
    [/Matches the metal color suggested in your camera result\./g, "Sesuai dengan warna emas yang disarankan dari hasil kamera Anda."],
    [
      /Reflects your preferred gold color\./g,
      "Sesuai dengan warna emas pilihan Anda.",
    ],
    [
      /One of the options within your selected budget\./g,
      "Salah satu pilihan dalam anggaran Anda.",
    ],
    [
      /A styling option to compare with your chosen color palette\./g,
      "Pilihan gaya untuk dibandingkan dengan palet Anda.",
    ],
    [/Its bold presence suits the strong contrast of your coloring\./g, "Tampilannya yang tegas serasi dengan kontras warna Anda yang kuat."],
    [/Its delicate scale suits the light, soft contrast of your coloring\./g, "Ukurannya yang halus serasi dengan kontras warna Anda yang lembut."],
    [/Its balanced scale suits the moderate contrast of your coloring\./g, "Ukurannya yang seimbang serasi dengan kontras warna Anda."],
    [/Its stones add the sparkle that suits your clear coloring\./g, "Kilau batunya serasi dengan warna Anda yang cerah."],
    [/Its soft finish suits your muted coloring\./g, "Permukaannya yang lembut serasi dengan warna Anda yang redup."],
    [/Its long, vertical line balances the soft width of your face\./g, "Garisnya yang memanjang menyeimbangkan wajah Anda yang membulat."],
    [/Its wider, horizontal line balances the length of your face\./g, "Garisnya yang melebar menyeimbangkan wajah Anda yang panjang."],
    [/Its curved shape softens the strong angles of your jaw\./g, "Bentuknya yang melengkung melembutkan garis rahang Anda yang tegas."],
    [/Its shape widens toward the bottom, balancing your narrower chin\./g, "Bentuknya yang melebar ke bawah menyeimbangkan dagu Anda yang lebih ramping."],
    [
      /An option to explore from this store's eligible selection\./g,
      "Pilihan yang sesuai dari koleksi toko ini.",
    ],
  ];
  return phrases.reduce(
    (text, [match, replacement]) => text.replace(match, replacement),
    reason,
  )
    .replace(/This piece has a verified ([a-z]+) accent you prefer\./g,
      (_, family) => "Aksen " + (families[family] ?? family) + " terverifikasi sesuai pilihan Anda.")
    .replace(/Compare its verified ([a-z]+) accent with the (.+?) you chose\./g,
      (_, family, shade) => "Bandingkan aksen " + (families[family] ?? family) + " terverifikasi dengan " + shadeName(shade) + " pilihan Anda.")
    .replace(/Compare its verified ([a-z]+) accent with (.+?) from your palette\./g,
      (_, family, shade) => "Bandingkan aksen " + (families[family] ?? family) + " terverifikasi dengan " + shadeName(shade) + " dari palet Anda.")
    .replace(/Its verified accent coordinates with the (.+?) you chose\./g,
      (_, shade) => "Aksen terverifikasi serasi dengan " + shadeName(shade) + " pilihan Anda.")
    .replace(/Its verified accent is one to compare with (.+?) from your palette\./g,
      (_, shade) => "Bandingkan aksen terverifikasi dengan " + shadeName(shade) + " dari palet Anda.");
}

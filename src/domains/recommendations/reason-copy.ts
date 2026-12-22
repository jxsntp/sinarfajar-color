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
    [/Its metal color is your second-best match\./g, "Warna emasnya adalah pilihan terbaik kedua untuk Anda."],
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
    [/Its soft, round shape (?=suits|follows)/g, "Bentuk bulatnya yang lembut "],
    [/Its smooth oval shape (?=suits|follows)/g, "Bentuk ovalnya yang halus "],
    [/Its graceful teardrop shape (?=suits|follows)/g, "Bentuk tetesannya yang anggun "],
    [/Its gentle, flowing shape (?=suits|follows)/g, "Bentuknya yang mengalir lembut "],
    [/Its open, linked design (?=suits|follows)/g, "Desain rantainya yang terbuka "],
    [/Its soft flower shape (?=suits|follows)/g, "Bentuk bunganya yang lembut "],
    [/Its soft fan shape (?=suits|follows)/g, "Bentuk kipasnya yang lembut "],
    [/Its slim marquise shape (?=suits|follows)/g, "Bentuk marquise-nya yang ramping "],
    [/Its light leaf shape (?=suits|follows)/g, "Bentuk daunnya yang ringan "],
    [/Its neat triangle shape (?=suits|follows)/g, "Bentuk segitiganya yang rapi "],
    [/Its design (?=suits|follows)/g, "Desainnya "],
    [/follows the same lines that suit your face\./g, "mengikuti garis yang cocok untuk wajah Anda."],
    [/suits your face because soft lines keep its natural harmony\./g, "cocok untuk wajah Anda karena garis lembut menjaga harmoni alaminya."],
    [/suits your face because graceful lines add definition to your soft curves\./g, "cocok untuk wajah Anda karena garis anggun mempertegas lekuk lembutnya."],
    [/suits your face because gentle lines soften your defined jawline\./g, "cocok untuk wajah Anda karena garis lembut melembutkan garis rahang Anda."],
    [/suits your face because it balances your delicate chin\./g, "cocok untuk wajah Anda karena menyeimbangkan dagu Anda yang halus."],
    [/suits your face because it balances your graceful length\./g, "cocok untuk wajah Anda karena menyeimbangkan bentuknya yang panjang dan anggun."],
    [/suits your face because it softens the angles around your cheekbones\./g, "cocok untuk wajah Anda karena melembutkan sudut di sekitar tulang pipi Anda."],
    [/suits your face because it balances your elegant jawline\./g, "cocok untuk wajah Anda karena menyeimbangkan garis rahang Anda yang elegan."],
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

import { describe, expect, it } from "vitest";
import { whatsappLink, whatsappNumber } from "@/domains/inquiries/queue";
import { reportToken } from "@/domains/operations/assist";
import { goldName } from "@/domains/sessions/mobile-copy";

describe("WhatsApp follow-up numbers", () => {
  it("turns Indonesian numbers into wa.me form", () => {
    expect(whatsappNumber("0811-555-0123")).toBe("628115550123");
    expect(whatsappNumber("+62 811 555 0123")).toBe("628115550123");
    expect(whatsappNumber("811 555 0123")).toBe("628115550123");
    expect(whatsappNumber("12")).toBeNull();
  });
  it("prefills a greeting with the customer's name and product", () => {
    const link = whatsappLink("0811 555 0123", "Sari", "Anting Batu");
    expect(link).toMatch(/^https:\/\/wa\.me\/628115550123\?text=/);
    expect(decodeURIComponent(link!.split("text=")[1])).toBe("Halo Sari, ini Sinar Fajar. Anda meminta kami menghubungi Anda tentang Anting Batu.");
  });
});

describe("staff assist codes", () => {
  const token = "report_" + "a".repeat(43);
  it("reads the token from a scanned report link or a pasted token", () => {
    expect(reportToken("https://color.example.test/results/" + token)).toBe(token);
    expect(reportToken("https://color.example.test/results/" + token + "/discover")).toBe(token);
    expect(reportToken(token)).toBe(token);
    expect(reportToken("hello world, not a report")).toBeNull();
  });
});

describe("gold names on the phone", () => {
  it("translates catalog gold tags", () => {
    expect(goldName("yellow", "id-ID")).toBe("Emas kuning");
    expect(goldName("Rose gold", "id-ID")).toBe("Emas rose");
    expect(goldName("white", "en-US")).toBe("White gold");
    expect(goldName("champagne", "id-ID")).toBe("champagne");
    expect(goldName(null, "id-ID")).toBe("");
  });
});

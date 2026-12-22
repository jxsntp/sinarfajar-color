import { describe, expect, it } from "vitest";
import { whatsappLink, whatsappNumber } from "@/domains/inquiries/queue";
import { goldName } from "@/domains/sessions/mobile-copy";

describe("WhatsApp follow-up numbers", () => {
  it("turns Indonesian numbers into wa.me form", () => {
    expect(whatsappNumber("0811-555-0123")).toBe("628115550123");
    expect(whatsappNumber("+62 811 555 0123")).toBe("628115550123");
    expect(whatsappNumber("811 555 0123")).toBe("628115550123");
    expect(whatsappNumber("12")).toBeNull();
  });
  it("prefills a greeting with the customer's name and product", () => {
    const link = whatsappLink("0811 555 0123", "Sari", "Stone Earrings");
    expect(link).toMatch(/^https:\/\/wa\.me\/628115550123\?text=/);
    expect(decodeURIComponent(link!.split("text=")[1])).toBe("Hello Sari, this is Sinar Fajar. You asked us to contact you about the Stone Earrings.");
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

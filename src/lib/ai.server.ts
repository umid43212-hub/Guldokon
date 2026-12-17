import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse } from "@lovable.dev/ai-gateway";

export type ProductCopyResult =
  | { ok: true; name: string; description: string }
  | { ok: false; error: string };

const stripEmoji = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s{2,}/g, " ").trim();

export async function writeProductCopy(imageUrls: string[], categoryName: string, hint: string): Promise<ProductCopyResult> {
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions:
        "Sen premium sovg'alar do'koni uchun professional kopirayter san. Do'kon gullar, shokolad va shirinlik to'plamlari, yumshoq o'yinchoqlar va bayram kostyumlari sotadi. " +
        "Suratlarni diqqat bilan, to'liq ko'rib chiq va mahsulot haqida o'zbek tilida, lotin alifbosida yoz. " +
        "Nomi: qisqa va aniq, 2-6 so'z, emojisiz. " +
        "Tavsif: xaridorga qaratilgan, sotuvchi va samimiy ohangda, to'liq ma'lumot bilan. Avval 1-2 gaplik jozibali kirish, keyin alohida qatorlarda tarkibi (suratda nima ko'rinsa: gul turi va rangi, shirinliklar, o'yinchoq, quti yoki o'ram), so'ngra kimga va qaysi munosabatga mos kelishi. " +
        "Har bir qatorni mos emoji bilan boshlagin, emojilarni did bilan ishlat (jami 4-8 ta). Qatorlarni yangi qatordan yoz. " +
        "Narx yozma: narxni admin o'zi kiritadi. Suratda yo'q narsani va aniq sonlarni o'ylab topma. Hashtag ishlatma.",
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `Bo'lim: ${categoryName || "noma'lum"}.${hint ? ` Admin izohi: ${hint}.` : ""} Shu mahsulot uchun nom va tavsif yoz.`,
            },
            ...imageUrls.map((url) => ({ type: "input_image" as const, image_url: url, detail: "auto" as const })),
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "product_copy",
          strict: true,
          schema: {
            type: "object",
            properties: { name: { type: "string" }, description: { type: "string" } },
            required: ["name", "description"],
            additionalProperties: false,
          },
        },
      },
    });

    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
    const parsed: unknown = JSON.parse(text);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("name" in parsed) ||
      !("description" in parsed) ||
      typeof parsed.name !== "string" ||
      typeof parsed.description !== "string"
    ) {
      return { ok: false, error: "Sun'iy intellekt javobini o'qib bo'lmadi. Qaytadan urinib ko'ring." };
    }
    return { ok: true, name: stripEmoji(parsed.name).slice(0, 120), description: parsed.description.trim().slice(0, 1500) };
  } catch (error) {
    console.error("writeProductCopy failed", error instanceof GatewayError ? error.toJSON() : error);
    if (error instanceof PaymentRequiredError) {
      return { ok: false, error: "Sun'iy intellekt uchun kreditlar tugagan." };
    }
    if (error instanceof RateLimitError) {
      return { ok: false, error: "Hozir so'rovlar juda ko'p. Birozdan keyin urinib ko'ring." };
    }
    return { ok: false, error: "Matnni yozib bo'lmadi. Qaytadan urinib ko'ring." };
  }
}

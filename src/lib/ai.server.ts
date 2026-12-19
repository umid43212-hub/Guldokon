import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse } from "@lovable.dev/ai-gateway";

export type ProductCopyResult =
  | { ok: true; name: string; description: string }
  | { ok: false; error: string };

const stripEmoji = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s{2,}/g, " ").trim();

const INSTRUCTIONS =
  "Sen premium sovg'alar do'koni uchun professional kopirayter san. Do'kon gullar, shokolad va shirinlik to'plamlari, yumshoq o'yinchoqlar va bayram kostyumlari sotadi. " +
  "Suratlarni diqqat bilan, to'liq ko'rib chiq va mahsulot haqida o'zbek tilida, lotin alifbosida yoz. " +
  "Nomi: qisqa va aniq, 2-6 so'z, emojisiz. " +
  "Tavsif: nafis va to'liq, aynan 6 qator, har qator bitta qisqa gap (eng ko'pi 11 so'z). 1-qator: his uyg'otadigan jozibali kirish. 2-qator: suratda ko'ringan asosiy narsa (gul turi va rangi, shirinlik, o'yinchoq yoki libos). 3-qator: bezagi (ko'katlar, o'ram, savat yoki quti, lenta). 4-qator: qanday taassurot qoldirishi. 5-qator: kimga va qaysi munosabatga mos. 6-qator: buyurtma qilishga muloyim chorlov. " +
  "Har bir qator mazmuniga mos bitta emoji bilan boshlansin (jami 6 ta, har xil), boshqa emoji qo'shma. Qatorlarni yangi qatordan yoz. Butun tavsif 480 belgidan oshmasin. Balandparvoz va takroriy so'zlardan qoch. Admin izohida mahsulot nomi berilgan bo'lsa, tavsif shu nomga mos bo'lsin. " +
  "Narx yozma: narxni admin o'zi kiritadi. Suratda yo'q narsani va aniq sonlarni o'ylab topma. Hashtag ishlatma.";

const userText = (categoryName: string, hint: string) =>
  `Bo'lim: ${categoryName || "noma'lum"}.${hint ? ` Admin izohi: ${hint}.` : ""} Shu mahsulot uchun nom va tavsif yoz.`;

function readCopy(text: string): ProductCopyResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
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
}

const COPY_SCHEMA = {
  type: "object",
  properties: { name: { type: "string" }, description: { type: "string" } },
  required: ["name", "description"],
  additionalProperties: false,
} as const;

// Hosts outside Lovable (Railway) have no Lovable AI key: there the owner's own Gemini key writes the texts.
async function writeWithGemini(apiKey: string, imageUrls: string[], categoryName: string, hint: string): Promise<ProductCopyResult> {
  const images: { type: "image_url"; image_url: { url: string } }[] = [];
  for (const url of imageUrls) {
    const res = await fetch(url);
    if (!res.ok) continue;
    const mime = res.headers.get("content-type") ?? "image/jpeg";
    if (!mime.startsWith("image/")) continue;
    const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
    images.push({ type: "image_url", image_url: { url: `data:${mime};base64,${base64}` } });
  }
  // Busy models answer 503 or hang, so a lighter model takes over.
  const models = [process.env["GEMINI_MODEL"], "gemini-3.8-flash", "gemini-3.5-flash-lite"].filter((m): m is string => Boolean(m));
  let res: Response | null = null;
  for (const model of models) {
    try {
      res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(25_000),
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: INSTRUCTIONS },
            { role: "user", content: [{ type: "text", text: userText(categoryName, hint) }, ...images] },
          ],
          response_format: { type: "json_schema", json_schema: { name: "product_copy", strict: true, schema: COPY_SCHEMA } },
        }),
      });
    } catch (error) {
      console.error(`Gemini ${model} did not answer`, error);
      res = null;
      continue;
    }
    if (res.ok) break;
    console.error(`Gemini ${model} failed [${res.status}]: ${await res.text()}`);
    if (res.status !== 503 && res.status !== 429 && res.status !== 404) break;
  }
  if (!res || !res.ok) {
    if (res?.status === 429) return { ok: false, error: "Hozir so'rovlar juda ko'p. Birozdan keyin urinib ko'ring." };
    return { ok: false, error: "Matnni yozib bo'lmadi. Qaytadan urinib ko'ring." };
  }
  const body: unknown = await res.json();
  const text =
    typeof body === "object" && body !== null && "choices" in body && Array.isArray(body.choices)
      ? (body.choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content
      : undefined;
  return readCopy(typeof text === "string" ? text : "");
}

export async function writeProductCopy(imageUrls: string[], categoryName: string, hint: string): Promise<ProductCopyResult> {
  try {
    const geminiKey = process.env["GEMINI_API_KEY"];
    if (!process.env["LOVABLE_API_KEY"] && geminiKey) {
      return await writeWithGemini(geminiKey, imageUrls, categoryName, hint);
    }
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: INSTRUCTIONS,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: userText(categoryName, hint),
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
          schema: COPY_SCHEMA,
        },
      },
    });

    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
    return readCopy(text);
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

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { loadShop, submitOrder } from "./shop.server";

export const getShop = createServerFn({ method: "GET" }).handler(async () => loadShop());

const orderSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(9).max(30),
  telegramUsername: z.string().trim().max(64),
  deliveryAddress: z.string().trim().max(300),
  note: z.string().trim().max(500),
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(99) }))
    .min(1)
    .max(50),
});

export const placeOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => orderSchema.parse(d))
  .handler(async ({ data }) => submitOrder(data));

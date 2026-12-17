import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { corsJson, corsPreflight } from "@/lib/cors";
import { notifyCustomerStatus } from "@/lib/telegram.server";

const body = z.object({ orderId: z.string().uuid() });

/** Admin only (signed-in admin's token): messages the buyer about the order's current status. */
export const Route = createFileRoute("/api/public/telegram/order-status")({
  server: {
    handlers: {
      OPTIONS: async () => corsPreflight(),
      POST: async ({ request }) => {
        const jwt = (request.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
        if (!jwt) return corsJson({ sent: false }, 401);
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const { data: who } = await db.auth.getUser(jwt);
        if (!who.user) return corsJson({ sent: false }, 401);
        const { data: role } = await db.from("user_roles").select("id").eq("user_id", who.user.id).eq("role", "admin").maybeSingle();
        if (!role) return corsJson({ sent: false }, 403);

        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return corsJson({ sent: false }, 400);
        const { data: order } = await db.from("orders").select("*").eq("id", parsed.data.orderId).maybeSingle();
        if (!order) return corsJson({ sent: false }, 404);
        return corsJson({ sent: await notifyCustomerStatus(db, order) });
      },
    },
  },
});

import { z } from "zod";

const period = z.object({ orders: z.coerce.number(), total: z.coerce.number() });

export const salesReportSchema = z.object({
  today: period,
  week: period,
  month: period,
  all: period,
  by_status: z.record(z.string(), z.coerce.number()),
  customers: z.coerce.number(),
  top: z.array(z.object({ name: z.string(), quantity: z.coerce.number(), total: z.coerce.number() })),
});

export type SalesReport = z.infer<typeof salesReportSchema>;

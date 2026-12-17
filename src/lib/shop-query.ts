import { queryOptions } from "@tanstack/react-query";
import { getShop } from "./shop.functions";

export const shopQuery = queryOptions({
  queryKey: ["shop"],
  queryFn: () => getShop(),
  staleTime: 60_000,
});

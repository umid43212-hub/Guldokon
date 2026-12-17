export function formatPrice(value: number): string {
  return `${value.toLocaleString("ru-RU").replace(/\u00a0|\u202f/g, " ")} so'm`;
}

export const ORDER_STATUSES = [
  { value: "new", label: "Yangi" },
  { value: "confirmed", label: "Tasdiqlangan" },
  { value: "delivering", label: "Yetkazilmoqda" },
  { value: "done", label: "Yetkazildi" },
  { value: "received", label: "Xaridor oldi" },
  { value: "cancelled", label: "Bekor qilingan" },
] as const;

export function statusLabel(value: string): string {
  return ORDER_STATUSES.find((s) => s.value === value)?.label ?? value;
}

export function telegramLink(username: string): string {
  return `https://t.me/${username.replace(/^@/, "").trim()}`;
}

export function phoneLink(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

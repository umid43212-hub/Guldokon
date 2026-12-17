/** The buyer confirms receipt only once the order is on its way or marked delivered. */
export const CONFIRMABLE_STATUSES = ["delivering", "done"];
export const canConfirmReceipt = (status: string) => CONFIRMABLE_STATUSES.includes(status);

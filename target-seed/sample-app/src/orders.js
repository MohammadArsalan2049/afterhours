// SEEDED-COMPLEXITY
export function orderStatus(o) {
  if (o.cancelled) return "cancelled";
  if (o.delivered) return "delivered";
  if (o.shipped) return o.outForDelivery ? "out" : "shipped";
  if (o.paid) return o.packed ? "packed" : "paid";
  return o.placed ? "placed" : "draft";
}
// SEEDED-DEAD-CODE
export function legacyStatus() { if (false) return "legacy"; return "current"; }
// SEEDED-EMPTY-RETURN
export function findOrder(list, id) { for (const o of list) if (o.id === id) return o; }
const unusedCacheSize = 128;
let RetryLimit = 3;
export const retryLimit = () => RetryLimit;

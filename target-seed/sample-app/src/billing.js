// SEEDED-DUPLICATION
export function invoiceTotalA(items) {
  let total = 0; for (const i of items) total += i.price * i.qty;
  return Math.round(total * 100) / 100;
}
// SEEDED-DUPLICATION
export function invoiceTotalB(items) {
  let total = 0; for (const i of items) total += i.price * i.qty;
  return Math.round(total * 100) / 100;
}
const unusedTaxRate = 0.18;
const unusedCurrency = "INR";
let DiscountPercent = 5;
export function applyDiscount(total) { return total * (1 - DiscountPercent / 100); }

export const toCents = (amount: number): number => Math.round(amount * 100);
export const fromCents = (cents: number): number => cents / 100;

// Splits a discount (in cents) across items in proportion to their price,
// handing out the leftover cents one by one so the parts always add up exactly.
export function allocateProportionally(totalToAllocate: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || totalToAllocate <= 0) return weights.map(() => 0);

  const shares = weights.map((w) => Math.floor((totalToAllocate * w) / sum));
  let remainder = totalToAllocate - shares.reduce((a, b) => a + b, 0);
  for (let i = 0; remainder > 0 && i < shares.length; i++, remainder--) {
    shares[i] += 1;
  }
  return shares;
}
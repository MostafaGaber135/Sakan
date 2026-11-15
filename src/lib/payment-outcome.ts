export type PaymentOutcome =
  | { kind: 'paysInFull'; piasters: 0 }
  | { kind: 'leavesOwing'; piasters: number }
  | { kind: 'leavesCredit'; piasters: number };

/** What a payment of `amount` leaves on a unit that owes `balance` (below zero means credit). */
export function paymentOutcome(balance: number, amount: number | null): PaymentOutcome | null {
  if (!amount) {
    return null;
  }
  const after = balance - amount;
  if (after === 0) {
    return { kind: 'paysInFull', piasters: 0 };
  }
  return after > 0
    ? { kind: 'leavesOwing', piasters: after }
    : { kind: 'leavesCredit', piasters: -after };
}

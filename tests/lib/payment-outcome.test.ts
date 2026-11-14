import { describe, expect, it } from 'vitest';
import { paymentOutcome } from '@/lib/payment-outcome';

describe('paymentOutcome', () => {
  it('says what is left owing after a partial payment', () => {
    expect(paymentOutcome(222_148, 5_000)).toEqual({ kind: 'leavesOwing', piasters: 217_148 });
  });

  it('says the balance is paid in full when the amount matches it', () => {
    expect(paymentOutcome(222_148, 222_148)).toEqual({ kind: 'paysInFull', piasters: 0 });
  });

  it('says how much credit an overpayment leaves, including on a unit already in credit', () => {
    expect(paymentOutcome(10_000, 15_000)).toEqual({ kind: 'leavesCredit', piasters: 5_000 });
    expect(paymentOutcome(-2_000, 1_000)).toEqual({ kind: 'leavesCredit', piasters: 3_000 });
  });

  it('has nothing to say before an amount is typed', () => {
    expect(paymentOutcome(222_148, null)).toBeNull();
  });
});

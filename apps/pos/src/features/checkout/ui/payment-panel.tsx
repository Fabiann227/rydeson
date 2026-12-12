'use client';

import type { ReactNode, Ref } from 'react';
import { money } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import { MAX_CASH_RECEIVED_AMOUNT } from '@/domain/money';
import { cashShortfall, quickCashAmounts, type PaymentMethod } from '@/domain/sale';
import { AmountField, Keypad } from './amount-controls';

export const CASH_INPUT_ID = 'kasir-uang-diterima';

/** States plainly that nothing here can be scanned. No pattern of any kind inside. */
function QrisPlaceholder() {
  const messages = useMessages();
  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="border-sim flex size-48 shrink-0 flex-col items-center justify-center gap-2 border-2 border-dashed p-3 text-center">
        <p className="text-sim font-bold">{messages.paymentMethods.qris_sim}</p>
        <p className="text-sim text-sm">{messages.checkout.qrisNotACode}</p>
      </div>
      <p className="max-w-xs min-w-48 flex-1">{messages.checkout.qrisNote}</p>
    </div>
  );
}

/**
 * Payment as a form in the content flow, never a dialog: method, amount received, quick
 * amounts, keypad and the change. Completing happens on the step button in the navy block.
 */
export function PaymentPanel({
  totalAmount,
  method,
  onMethod,
  cashDigits,
  onCashDigits,
  cashAtMaximum,
  saving,
  alert,
  orderDetails,
  onEnter,
  onBack,
  cashRef,
  methodRef,
}: {
  totalAmount: number;
  method: PaymentMethod;
  onMethod: (method: PaymentMethod) => void;
  cashDigits: string;
  /** Receives candidate digits; the screen refuses amounts above the maximum. */
  onCashDigits: (digits: string) => void;
  cashAtMaximum: boolean;
  saving: boolean;
  alert: ReactNode;
  /** On a phone: the order lines behind a disclosure. */
  orderDetails: ReactNode;
  onEnter: () => void;
  onBack: () => void;
  cashRef: Ref<HTMLInputElement>;
  methodRef: Ref<HTMLFieldSetElement>;
}) {
  const messages = useMessages();
  const text = messages.checkout;
  const nothingToPay = totalAmount === 0;
  const received = cashDigits === '' ? null : Number(cashDigits);
  const shortfall = received === null ? 0 : cashShortfall(totalAmount, received);
  const [exact, ...rounded] = quickCashAmounts(totalAmount);

  return (
    <section
      aria-labelledby="kasir-pembayaran"
      className="pos-sheet mx-4 mb-4 flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="border-line flex min-h-14 shrink-0 items-center justify-between gap-2 border-b px-4">
        <h2 id="kasir-pembayaran" className="text-xl font-extrabold">
          {text.paymentHeading}
        </h2>
        <button type="button" className="btn btn-text btn-lg" disabled={saving} onClick={onBack}>
          {text.backToOrder}
        </button>
      </div>

      <div className="min-h-0 flex-1 p-4 md:overflow-y-auto">
        <div className="max-w-2xl space-y-4">
          {alert}
          <div className="md:hidden">{orderDetails}</div>

          {nothingToPay ? (
            <div>
              <p className="text-sm font-semibold">{text.cashReceived}</p>
              <p className="pos-num text-2xl">{money(0)}</p>
              <p className="mt-2">{text.nothingToPay}</p>
            </div>
          ) : (
            <>
              <Segmented
                legend={text.paymentMethod}
                name="metode-pembayaran"
                value={method}
                onChange={onMethod}
                disabled={saving}
                groupRef={methodRef}
                options={[
                  { value: 'cash', label: messages.paymentMethods.cash },
                  { value: 'qris_sim', label: messages.paymentMethods.qris_sim },
                ]}
              />

              {method === 'cash' ? (
                <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
                  <div className="min-w-0 flex-1 space-y-4">
                    <AmountField
                      label={text.cashReceived}
                      adornment="Rp"
                      digits={cashDigits}
                      onDigits={onCashDigits}
                      onEnter={onEnter}
                      disabled={saving}
                      describedBy="kasir-hasil-tunai"
                      inputRef={cashRef}
                      inputId={CASH_INPUT_ID}
                    />
                    {cashAtMaximum ? (
                      <p className="text-stock-low text-sm font-bold">{text.cashMaximum}</p>
                    ) : null}
                    <div
                      role="group"
                      aria-label={text.quickAmounts}
                      className="grid grid-cols-2 gap-2"
                    >
                      <button
                        type="button"
                        className="btn btn-outline btn-lg"
                        disabled={saving}
                        onClick={() => onCashDigits(String(exact))}
                      >
                        {text.exactAmount}
                      </button>
                      {rounded.map((amount) => (
                        <button
                          key={amount}
                          type="button"
                          className="btn btn-outline btn-lg pos-num"
                          disabled={saving}
                          onClick={() => onCashDigits(String(amount))}
                        >
                          {money(amount)}
                        </button>
                      ))}
                    </div>
                    <div id="kasir-hasil-tunai" aria-live="polite">
                      {received === null ? (
                        <p className="text-ink-muted">{text.enterAmount}</p>
                      ) : shortfall > 0 ? (
                        <>
                          <p className="text-danger text-sm font-bold">{text.short}</p>
                          <p className="pos-num text-danger text-2xl">{money(shortfall)}</p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm">{text.change}</p>
                          <p className="pos-num text-2xl">{money(received - totalAmount)}</p>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 lg:w-64">
                    <Keypad
                      disabled={saving}
                      onKey={(key) => onCashDigits(`${cashDigits}${key}`)}
                      onBackspace={() => onCashDigits(cashDigits.slice(0, -1))}
                    />
                  </div>
                </div>
              ) : (
                <QrisPlaceholder />
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** Whether candidate digits are an amount the cash field accepts (FR-9). */
export function isAcceptableCash(digits: string): boolean {
  return digits === '' || Number(digits) <= MAX_CASH_RECEIVED_AMOUNT;
}

'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { money, quantity } from '@/components/format';
import { CounterHeading } from '@/components/page-layout';
import { ORDER_ID } from '@/components/skip-link';
import type { Role } from '@/domain/permissions';
import { formatMessage } from '@/messages';
import type { CatalogResponse } from '../schema';
import { OwnerBranchNotice, SavedRow } from './checkout-chrome';
import { DiscountPanel } from './discount-panel';
import { PayButton, TrayFoot } from './tray-foot';
import { PaymentPanel } from './payment-panel';
import { PromoPanel } from './promo-panel';
import { PrintButton } from './print-button';
import { ProductBoard, SEARCH_INPUT_ID } from './product-board';
import { Receipt } from './receipt';
import { DISCOUNT_CONTROL_ID, Slip } from './slip';
import {
  focusLater,
  PAYMENT_ALERT_ID,
  SLIP_ALERT_ID,
  STEP_REASON_ID,
  useCheckout,
} from './use-checkout';

/**
 * The sale screen (04-ui-plan.md, 13.2): the contact sheet of products on the left, the slip
 * on the right, and the navy block holding the one amount to say out loud with the one button
 * that takes the next step. Five modes swap the pane contents; the block never moves. State
 * and every reaction to what the server answers live in the useCheckout hook.
 */
export function Checkout({
  initialCatalog,
  role,
  branchId,
  initialPromoId = null,
}: {
  initialCatalog: CatalogResponse;
  role: Role;
  branchId: string;
  /** Plan 13.7: the promo `/kasir?promo={id}` asks for, already chosen in the slot. */
  initialPromoId?: string | null;
}) {
  const router = useRouter();
  const checkout = useCheckout(initialCatalog, branchId, initialPromoId);
  const {
    messages,
    locale,
    text,
    cart,
    restored,
    signOut,
    catalog,
    catalogFailed,
    mode,
    slipOpen,
    setSlipOpen,
    query,
    setQuery,
    categoryId,
    setCategoryId,
    flashingId,
    limit,
    boardNote,
    undoCart,
    slipAlert,
    stockFlags,
    discountDropped,
    draft,
    setDraft,
    promoDraft,
    setPromoDraft,
    promoRefusal,
    appliedPromo,
    promoPreviewTotals,
    method,
    cashDigits,
    cashAtMaximum,
    saving,
    paymentAlert,
    completed,
    polite,
    searchRef,
    cashRef,
    methodRef,
    discountValueRef,
    quantities,
    itemCount,
    totals,
    previewTotals,
    maximumFor,
    step,
    loadCatalog,
    addProduct,
    addFirstMatch,
    changeQuery,
    setLineQuantity,
    removeLine,
    clearOrder,
    undoClear,
    openDiscount,
    removeDiscount,
    openPromo,
    removePromo,
    backToOrder,
    changeCashDigits,
    changeMethod,
    activateStep,
    clearForBranchChange,
  } = checkout;

  const itemCountText = formatMessage(text.itemCount, { n: quantity(itemCount) });
  const editable = mode === 'pesanan';
  const phoneStep = mode !== 'pesanan' || slipOpen;
  const leftHiddenOnPhone = (mode === 'pesanan' && slipOpen) || mode === 'selesai';
  const slipHiddenOnPhone =
    (mode === 'pesanan' && !slipOpen) ||
    mode === 'diskon' ||
    mode === 'promo' ||
    mode === 'pembayaran';

  const savedRow = (className: string) =>
    completed ? (
      <SavedRow
        saleNumber={completed.saleNumber}
        role={role}
        onSwitchRole={() => signOut('switch-role')}
        className={className}
      />
    ) : null;

  const slipTop = (
    <>
      {slipAlert ? (
        <div
          id={SLIP_ALERT_ID}
          role="alert"
          tabIndex={-1}
          className="notice notice-error mx-4 mt-3"
        >
          <p className="font-bold">{slipAlert.headline}</p>
          {slipAlert.changes.length > 0 ? (
            <ul className="mt-1 list-disc pl-5">
              {slipAlert.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {restored && cart.lines.length > 0 ? (
        <p role="status" className="notice mx-4 mt-3">
          {text.orderRestored}
        </p>
      ) : null}
      {discountDropped ? (
        <p role="status" className="notice notice-warning mx-4 mt-3">
          {text.discountRemovedOverSubtotal}
        </p>
      ) : null}
      {undoCart && cart.lines.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 px-4 pt-3">
          <p>{text.orderCleared}</p>
          <button
            type="button"
            id="kasir-urungkan"
            className="btn btn-outline btn-lg"
            onClick={undoClear}
          >
            {text.undo}
          </button>
        </div>
      ) : null}
    </>
  );

  const slipHeader = (
    <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-2 px-4 pt-2 pb-1">
      {editable ? (
        <button
          type="button"
          className="btn btn-text btn-lg -ml-3 md:hidden"
          onClick={() => {
            setSlipOpen(false);
            focusLater(SEARCH_INPUT_ID);
          }}
        >
          {messages.common.back}
        </button>
      ) : null}
      <h2 className="min-w-0 flex-1 truncate text-xl font-extrabold">
        <span>{text.order}</span>{' '}
        <span className="text-ink-muted text-sm font-semibold">· {itemCountText}</span>
      </h2>
      {editable && cart.lines.length > 0 ? (
        <button type="button" className="btn btn-text btn-lg" onClick={clearOrder}>
          {text.clearOrder}
        </button>
      ) : null}
      {mode === 'diskon' || mode === 'promo' || mode === 'pembayaran' ? (
        <button
          type="button"
          className="btn btn-text btn-lg"
          disabled={saving}
          onClick={() => backToOrder(SEARCH_INPUT_ID)}
        >
          {text.editOrder}
        </button>
      ) : null}
    </div>
  );

  const footLabel =
    mode === 'selesai' && completed
      ? completed.payment.method === 'cash'
        ? text.change
        : text.paidQris
      : text.total;
  const previewedTotals =
    mode === 'diskon' ? previewTotals : mode === 'promo' ? promoPreviewTotals : null;
  const footAmount =
    mode === 'selesai' && completed
      ? money(
          completed.payment.method === 'cash'
            ? completed.payment.changeAmount
            : completed.totalAmount,
        )
      : money(previewedTotals ? previewedTotals.totalAmount : totals.totalAmount);

  return (
    <div className="kasir-page">
      <CounterHeading
        screen={text.title}
        branchName={catalog.branch.name}
        note={
          role === 'owner' ? (
            <OwnerBranchNotice
              branchName={catalog.branch.name}
              hasOrder={cart.lines.length > 0}
              onLeave={() => {
                clearForBranchChange();
                router.push('/kasir');
              }}
            />
          ) : undefined
        }
      />

      <div data-kasir data-phone-chrome={phoneStep ? 'step' : 'board'} className="kasir">
        <div className={`kasir-left ${leftHiddenOnPhone ? 'max-md:hidden' : ''} print:hidden`}>
          {mode === 'diskon' ? (
            <DiscountPanel
              draft={draft}
              onDraft={setDraft}
              subtotalAmount={totals.subtotalAmount}
              preview={previewTotals}
              onEnter={activateStep}
              onBack={() => backToOrder(DISCOUNT_CONTROL_ID)}
              valueRef={discountValueRef}
            />
          ) : mode === 'promo' ? (
            <PromoPanel
              promos={catalog.activePromos}
              selectedId={promoDraft}
              onSelect={setPromoDraft}
              preview={
                promoPreviewTotals
                  ? {
                      discountAmount: promoPreviewTotals.promoDiscountAmount,
                      totalAmount: promoPreviewTotals.totalAmount,
                    }
                  : null
              }
              refusal={promoRefusal}
              onBack={() => backToOrder(DISCOUNT_CONTROL_ID)}
            />
          ) : mode === 'pembayaran' ? (
            <PaymentPanel
              totalAmount={totals.totalAmount}
              method={method}
              onMethod={changeMethod}
              cashDigits={cashDigits}
              onCashDigits={changeCashDigits}
              cashAtMaximum={cashAtMaximum}
              saving={saving}
              onEnter={activateStep}
              onBack={() => backToOrder(SEARCH_INPUT_ID)}
              cashRef={cashRef}
              methodRef={methodRef}
              alert={
                paymentAlert ? (
                  <p
                    id={PAYMENT_ALERT_ID}
                    role="alert"
                    tabIndex={-1}
                    className="notice notice-error"
                  >
                    {paymentAlert.message}
                  </p>
                ) : null
              }
              orderDetails={
                <details className="border-line border-b pb-2">
                  <summary className="text-accent flex min-h-12 items-center font-bold underline underline-offset-4">
                    {formatMessage(text.viewDetails, { n: quantity(itemCount) })}
                  </summary>
                  <ul className="text-sm">
                    {cart.lines.map((line) => (
                      <li key={line.productId} className="flex justify-between gap-4 py-1">
                        <span className="min-w-0 break-words">
                          {quantity(line.quantity)} × {line.name}
                        </span>
                        <span className="pos-num shrink-0">
                          {money(line.unitPriceAmount * line.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              }
            />
          ) : catalogFailed ? (
            <div className="pos-sheet m-4 p-4">
              <p className="notice notice-error">{text.catalogFailed}</p>
              <button
                type="button"
                className="btn btn-outline btn-lg mt-3"
                onClick={() => void loadCatalog(true)}
              >
                {messages.common.reload}
              </button>
            </div>
          ) : (
            <>
              {savedRow('max-md:hidden')}
              <ProductBoard
                catalog={catalog}
                quantities={quantities}
                query={query}
                onQuery={changeQuery}
                categoryId={categoryId}
                onCategory={(next) => {
                  setCategoryId(next);
                  setQuery('');
                }}
                flashingId={flashingId}
                onAdd={addProduct}
                onAddFirstMatch={addFirstMatch}
                searchRef={searchRef}
                note={boardNote}
                emptyAction={
                  role === 'owner' ? (
                    <Link href="/produk" className="pos-link inline-flex min-h-12 items-center">
                      {text.openProducts}
                    </Link>
                  ) : (
                    <p className="text-ink-muted">{text.noActiveProductsStaff}</p>
                  )
                }
              />
            </>
          )}
        </div>

        <div className="kasir-tray">
          <section
            id={ORDER_ID}
            tabIndex={-1}
            aria-label={mode === 'selesai' ? messages.receipt.heading : text.order}
            className={`kasir-slip bg-surface md:bg-transparent ${
              slipHiddenOnPhone ? 'max-md:hidden' : ''
            }`}
          >
            {mode === 'selesai' && completed ? (
              <>
                {savedRow('md:hidden print:hidden')}
                <div className="border-line flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4 print:hidden">
                  <h2 className="text-xl font-extrabold">{messages.receipt.heading}</h2>
                  <PrintButton />
                </div>
                <div className="min-h-0 flex-1 p-4 md:overflow-y-auto">
                  <Receipt sale={completed} messages={messages} locale={locale} />
                </div>
              </>
            ) : (
              <Slip
                cart={cart}
                totals={totals}
                editable={editable}
                maximumFor={maximumFor}
                limit={limit}
                flags={stockFlags}
                top={slipTop}
                header={slipHeader}
                onQuantity={setLineQuantity}
                onRemove={removeLine}
                promoName={appliedPromo?.name ?? null}
                hasPromoToday={catalog.activePromos.length > 0}
                onOpenDiscount={openDiscount}
                onRemoveDiscount={removeDiscount}
                onOpenPromo={openPromo}
                onRemovePromo={removePromo}
              />
            )}
          </section>

          <TrayFoot
            label={footLabel}
            amount={footAmount}
            reason={step.reason}
            reasonId={STEP_REASON_ID}
            phoneLead={
              mode === 'pesanan' && !slipOpen
                ? {
                    label: formatMessage(text.viewOrder, { n: quantity(itemCount) }),
                    onActivate: () => {
                      setSlipOpen(true);
                      focusLater(ORDER_ID);
                    },
                  }
                : undefined
            }
          >
            <PayButton
              label={step.label}
              shortLabel={step.shortLabel}
              available={step.reason === null}
              busy={saving}
              reasonId={STEP_REASON_ID}
              keyHint="F9"
              onActivate={activateStep}
            />
          </TrayFoot>
        </div>

        <div className="sr-only" aria-live="polite" role="status">
          {polite}
        </div>
      </div>
    </div>
  );
}

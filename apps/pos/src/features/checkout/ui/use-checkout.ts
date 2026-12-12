'use client';

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { callApi } from '@/components/client-api';
import { money, quantity } from '@/components/format';
import { useLocale, useMessages } from '@/components/locale-provider';
import { getLastSeenReset, getServerResetSnapshot, subscribeReset } from '@/components/reset-store';
import { useSignOut } from '@/components/use-sign-out';
import { maxQuantityFor, reconcileCart, type CartChange, type CartLine } from '@/domain/cart';
import {
  calculateSale,
  cashShortfall,
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  validateDiscount,
  type PaymentMethod,
} from '@/domain/sale';
import { formatMessage, type Messages } from '@/messages';
import type { CatalogResponse, CompleteSaleRequest, Sale } from '../schema';
import { normaliseDigits } from './amount-controls';
import { dispatchCart, getCart, useCart } from './cart-store';
import { draftDiscount, draftProblem, type DiscountDraft } from './discount-panel';
import { isAcceptableCash } from './payment-panel';
import { PROMO_HEADING_ID, PROMO_RADIO_SELECTOR } from './promo-panel';
import { SEARCH_INPUT_ID } from './product-board';
import { decreaseButtonId, DISCOUNT_CONTROL_ID, PROMO_CONTROL_ID, type LineLimit } from './slip';

export type Product = CatalogResponse['products'][number];
export type Mode = 'pesanan' | 'diskon' | 'promo' | 'pembayaran' | 'selesai';

/** What the slip says after the server refused a sale or the data changed under the order. */
type SlipAlert = { headline: string; changes: string[] };
/** What the payment panel says after a failed attempt that keeps the order as it is. */
type PaymentAlert = { message: string; retry: boolean };

const STEP_GUARD_MS = 300;
const FLASH_MS = 120;
const ANNOUNCE_DELAY_MS = 500;
export const SLIP_ALERT_ID = 'kasir-peringatan';
export const PAYMENT_ALERT_ID = 'kasir-peringatan-bayar';
export const STEP_REASON_ID = 'kasir-alasan';

/** Runs after React has committed, so the element to focus exists. */
export function focusLater(target: string | (() => HTMLElement | null | undefined)) {
  window.requestAnimationFrame(() => {
    const element = typeof target === 'string' ? document.getElementById(target) : target();
    element?.focus();
  });
}

function describeChange(change: CartChange, soldOutIds: Set<string>, text: Messages['checkout']) {
  switch (change.kind) {
    case 'price_changed':
      return formatMessage(text.priceChanged, {
        name: change.name,
        from: money(change.from),
        to: money(change.to),
      });
    case 'removed':
      return formatMessage(
        soldOutIds.has(change.productId) ? text.productSoldOut : text.productRemoved,
        { name: change.name },
      );
    case 'quantity_reduced':
      return formatMessage(text.quantityReduced, {
        name: change.name,
        from: change.from,
        to: change.to,
      });
    case 'discount_removed':
      return text.discountRemovedOverSubtotal;
    case 'promo_removed':
      // FR-56: the promo left the branch's list — deactivated, out of period, or at its limit.
      return text.promoRemovedNotActive;
  }
}

/**
 * The state of the sale screen: the order, the mode, the catalogue as last loaded, payment
 * and discount entry, and every reaction to what the server answers (PRD flow 1, 7a–7f).
 * All arithmetic comes from the domain functions the server also uses. The view is in
 * the Checkout component.
 */
export function useCheckout(
  initialCatalog: CatalogResponse,
  branchId: string,
  initialPromoId: string | null = null,
) {
  const messages = useMessages();
  const locale = useLocale();
  const text = messages.checkout;
  const { cart, restored } = useCart();
  const { signOut } = useSignOut();

  const [catalog, setCatalog] = useState(initialCatalog);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [mode, setMode] = useState<Mode>('pesanan');
  // Only matters below 768 px, where the order is its own step.
  const [slipOpen, setSlipOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [flashingId, setFlashingId] = useState<string | null>(null);
  const [limit, setLimit] = useState<LineLimit | null>(null);
  const [boardNote, setBoardNote] = useState<string | null>(null);
  const [undoCart, setUndoCart] = useState<typeof cart | null>(null);
  const [slipAlert, setSlipAlert] = useState<SlipAlert | null>(null);
  const [stockFlags, setStockFlags] = useState<Record<string, number>>({});
  const [discountDropped, setDiscountDropped] = useState(false);
  const [draft, setDraft] = useState<DiscountDraft>({ type: 'percent', digits: '' });
  // The promo chosen in the panel but not yet applied, and the last refusal in words (FR-56).
  const [promoDraft, setPromoDraft] = useState<string | null>(null);
  const [promoRefusal, setPromoRefusal] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [cashDigits, setCashDigits] = useState('');
  const [cashAtMaximum, setCashAtMaximum] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paymentAlert, setPaymentAlert] = useState<PaymentAlert | null>(null);
  const [waitUntilRetry, setWaitUntilRetry] = useState(false);
  const [completed, setCompleted] = useState<Sale | null>(null);
  const [polite, setPolite] = useState('');

  const searchRef = useRef<HTMLInputElement>(null);
  const cashRef = useRef<HTMLInputElement>(null);
  const methodRef = useRef<HTMLFieldSetElement>(null);
  const discountValueRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);
  const stepLabelChangedAt = useRef(0);
  const seenReset = useRef<string | null | undefined>(undefined);
  // What the reset handler changed in the order since the last attempt to complete a sale.
  // A refused sale can itself be the first response that reveals the reset; both handlers
  // then reconcile, and only the first one to finish still sees the differences.
  const resetChanges = useRef<string[]>([]);

  const productsById = new Map(catalog.products.map((product) => [product.id, product]));
  const promosById = new Map(catalog.activePromos.map((promo) => [promo.id, promo]));
  const appliedPromo = cart.promoId === null ? null : (promosById.get(cart.promoId) ?? null);

  /**
   * FR-7: the one reduction an order carries, built from whichever of the two it holds. A
   * promo the branch catalogue no longer lists contributes nothing, so the slip can never
   * show a discount the server would refuse to give.
   */
  function reductionOf(order: typeof cart) {
    if (order.discount) {
      return { kind: 'discount' as const, discount: order.discount };
    }
    const promo = order.promoId === null ? undefined : promosById.get(order.promoId);
    return promo ? { kind: 'promo' as const, promoId: promo.id, rule: promo.rule } : null;
  }
  const quantities = new Map(cart.lines.map((line) => [line.productId, line.quantity]));
  const itemCount = cart.lines.reduce((sum, line) => sum + line.quantity, 0);
  const totals = calculateSale({
    lines: cart.lines,
    reduction: reductionOf(cart),
    tax: catalog.tax,
  });
  const flaggedCount = cart.lines.filter(
    (line) => line.productId in stockFlags && line.quantity > stockFlags[line.productId],
  ).length;

  const draftValue = draftDiscount(draft);
  const draftIsValid =
    draftValue !== null && validateDiscount(totals.subtotalAmount, draftValue).ok;
  const previewTotals = draftIsValid
    ? calculateSale({
        lines: cart.lines,
        reduction: { kind: 'discount', discount: draftValue },
        tax: catalog.tax,
      })
    : null;

  const draftPromo = promoDraft === null ? undefined : promosById.get(promoDraft);
  const promoPreviewTotals =
    draftPromo === undefined || draftPromo.claimsLeft === 0
      ? null
      : calculateSale({
          lines: cart.lines,
          reduction: { kind: 'promo', promoId: draftPromo.id, rule: draftPromo.rule },
          tax: catalog.tax,
        });

  const received = cashDigits === '' ? null : Number(cashDigits);
  const shortfall = received === null ? 0 : cashShortfall(totals.totalAmount, received);
  const cashCovers = totals.totalAmount === 0 || (received !== null && shortfall === 0);

  const maximumFor = (productId: string) =>
    maxQuantityFor(productsById.get(productId)?.stockOnHand ?? null);

  // ── Step button: label, availability and the reason when unavailable ────────────────
  const step = (() => {
    if (mode === 'pesanan') {
      const reason =
        cart.lines.length === 0
          ? text.reasonEmpty
          : flaggedCount > 0
            ? text.reasonFlagged
            : catalogFailed
              ? text.reasonCatalog
              : null;
      return { label: text.pay, shortLabel: undefined, reason };
    }
    if (mode === 'diskon') {
      return {
        label: text.applyDiscount,
        shortLabel: text.applyDiscountShort,
        reason: draftProblem(draft, totals.subtotalAmount, messages),
      };
    }
    if (mode === 'promo') {
      return {
        label: text.applyPromo,
        shortLabel: text.applyPromoShort,
        reason: promoPreviewTotals === null ? text.promoEmpty : null,
      };
    }
    if (mode === 'selesai') {
      return { label: text.newSale, shortLabel: undefined, reason: null };
    }
    if (saving) {
      return { label: messages.common.saving, shortLabel: undefined, reason: null };
    }
    const reason = waitUntilRetry
      ? text.reasonWait
      : method === 'cash' && !cashCovers
        ? received === null
          ? text.enterAmount
          : formatMessage(text.reasonShort, { amount: money(shortfall) })
        : null;
    if (paymentAlert?.retry) {
      return { label: messages.common.retry, shortLabel: undefined, reason };
    }
    return method === 'cash' || totals.totalAmount === 0
      ? { label: text.complete, shortLabel: text.completeShort, reason }
      : { label: text.markPaid, shortLabel: text.markPaidShort, reason };
  })();

  // A double tap on "Bayar" must not also confirm: ignore activation right after a relabel.
  useEffect(() => {
    stepLabelChangedAt.current = performance.now();
  }, [step.label]);

  // ── Announcements ────────────────────────────────────────────────────────────────────
  const totalText = (amount: number) => money(amount);

  function announceCart(template: string, values: Record<string, string | number> = {}) {
    const next = getCart();
    const nextTotals = calculateSale({
      lines: next.lines,
      reduction: reductionOf(next),
      tax: catalog.tax,
    });
    setPolite(formatMessage(template, { ...values, total: totalText(nextTotals.totalAmount) }));
  }

  // While the amount is being typed, say the change or the shortfall once typing pauses.
  useEffect(() => {
    if (mode !== 'pembayaran' || method !== 'cash' || received === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      setPolite(
        shortfall > 0
          ? formatMessage(text.announceShort, { amount: money(shortfall) })
          : formatMessage(text.announceChange, {
              amount: money(received - totals.totalAmount),
            }),
      );
    }, ANNOUNCE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [mode, method, received, shortfall, totals.totalAmount, text]);

  // ── Catalogue: reloaded after a sale, a refusal, a reset and when the window returns ──
  async function loadCatalog(required: boolean): Promise<CatalogResponse | null> {
    // The owner must name the branch; staff may, and it is always their own (api.md).
    const result = await callApi<CatalogResponse>(
      'GET',
      `/api/v1/catalog?branchId=${encodeURIComponent(branchId)}`,
    );
    if (result.ok) {
      setCatalog(result.data);
      setCatalogFailed(false);
      return result.data;
    }
    if (required) {
      setCatalogFailed(true);
    }
    return null;
  }

  /**
   * Brings the order in line with a fresh catalogue (flows 7a and 7c) with `reconcileCart`.
   * After a stock refusal the short lines are kept and flagged, so the cashier decides
   * whether to reduce or remove them; every other change is applied and listed.
   */
  function reconcileOrder(fresh: CatalogResponse, keepShortLines: boolean): string[] {
    const current = getCart();
    if (current.lines.length === 0) {
      setStockFlags({});
      return [];
    }
    const { cart: reconciled, changes } = reconcileCart(current, fresh);
    const freshIds = new Set(fresh.products.map((product) => product.id));
    const soldOutIds = new Set(
      changes
        .filter((change) => change.kind === 'removed' && freshIds.has(change.productId))
        .map((change) => (change.kind === 'removed' ? change.productId : '')),
    );
    const flags: Record<string, number> = {};
    let listed = changes;
    if (keepShortLines) {
      listed = [];
      for (const change of changes) {
        if (change.kind === 'quantity_reduced') {
          flags[change.productId] = change.to;
        } else if (change.kind === 'removed' && soldOutIds.has(change.productId)) {
          flags[change.productId] = 0;
        } else if (change.kind !== 'discount_removed') {
          listed.push(change);
        }
      }
    }
    const reconciledById = new Map(reconciled.lines.map((line) => [line.productId, line]));
    const lines =
      Object.keys(flags).length === 0
        ? reconciled.lines
        : current.lines.flatMap((line) => {
            const updated = reconciledById.get(line.productId);
            if (updated) {
              return [{ ...updated, quantity: line.quantity }];
            }
            return line.productId in flags ? [line] : [];
          });
    if (changes.length > 0) {
      // Untouched orders are left alone, so a restored order keeps its notice.
      dispatchCart({
        type: 'replace',
        cart: {
          saleId: current.saleId,
          lines,
          discount: keepShortLines ? current.discount : reconciled.discount,
          // FR-56: a promo that has left this branch catalogue is dropped whatever else the
          // reconciliation keeps, because the server would refuse the claim either way.
          promoId: reconciled.promoId,
        },
      });
    }
    setStockFlags(flags);
    return listed.map((change) => describeChange(change, soldOutIds, text));
  }

  const onResetSeen = useEffectEvent(async () => {
    const fresh = await loadCatalog(true);
    if (!fresh) {
      return;
    }
    const changes = reconcileOrder(fresh, false);
    if (changes.length > 0) {
      resetChanges.current = changes;
      setSlipAlert({ headline: text.orderUpdatedAfterReset, changes });
      if (mode !== 'selesai') {
        setMode('pesanan');
      }
    }
  });

  const onFirstRender = useEffectEvent(() => {
    // A restored order is checked against the catalogue this page was rendered with.
    const changes = reconcileOrder(initialCatalog, false);
    if (changes.length > 0) {
      setSlipAlert({ headline: text.orderUpdated, changes });
    }
    /*
     * Plan 13.7: "Pakai di Kasir" opens `/kasir?promo={id}` with that promo already in the
     * reduction slot. It is applied only if the branch catalogue still offers it with claims
     * left; a stale link therefore changes nothing rather than putting a promo in the slot
     * that the server would refuse.
     */
    const asked = initialPromoId === null ? undefined : promosById.get(initialPromoId);
    if (asked !== undefined && asked.claimsLeft > 0) {
      dispatchCart({ type: 'setPromo', promoId: asked.id });
    }
  });

  const lastSeenReset = useSyncExternalStore(
    subscribeReset,
    getLastSeenReset,
    getServerResetSnapshot,
  );
  useEffect(() => {
    if (seenReset.current === undefined) {
      // Deferred so the order read from this device is in place; the reset known at that
      // moment is the baseline, and only a later one reloads the catalogue.
      const timer = window.setTimeout(() => {
        seenReset.current = getLastSeenReset();
        onFirstRender();
      }, 0);
      return () => window.clearTimeout(timer);
    }
    const current = getLastSeenReset();
    if (current !== seenReset.current) {
      const isFirstKnown = seenReset.current === null;
      seenReset.current = current;
      if (!isFirstKnown) {
        void onResetSeen();
      }
    }
  }, [lastSeenReset]);

  const onWindowReturn = useEffectEvent(() => {
    if (document.visibilityState === 'visible' && !savingRef.current) {
      void loadCatalog(false);
    }
  });
  useEffect(() => {
    document.addEventListener('visibilitychange', onWindowReturn);
    return () => document.removeEventListener('visibilitychange', onWindowReturn);
  }, []);

  // ── Order changes ────────────────────────────────────────────────────────────────────
  function clearTransientNotes() {
    setLimit(null);
    setBoardNote(null);
    setUndoCart(null);
    setDiscountDropped(false);
    setPromoRefusal(null);
  }

  function flash(productId: string) {
    setFlashingId(productId);
    window.setTimeout(
      () => setFlashingId((current) => (current === productId ? null : current)),
      FLASH_MS,
    );
  }

  function addProduct(product: Product) {
    if (mode === 'diskon' || mode === 'promo' || mode === 'pembayaran') {
      return;
    }
    if (mode === 'selesai') {
      // The next customer's first product replaces the receipt with a new slip.
      setCompleted(null);
      setMode('pesanan');
    }
    const current = getCart();
    const maximum = maxQuantityFor(product.stockOnHand);
    const existing = current.lines.find((line) => line.productId === product.id);
    clearTransientNotes();
    if (maximum < 1) {
      setPolite(formatMessage(text.announceOutOfStock, { name: product.name }));
      return;
    }
    if (existing && existing.quantity >= maximum) {
      const kind = maximum === MAX_LINE_QUANTITY ? 'maximum' : 'stock';
      setLimit({ productId: product.id, kind, available: maximum });
      setPolite(
        kind === 'stock'
          ? formatMessage(text.stockOnly, { n: quantity(maximum) })
          : text.maxPerProduct,
      );
      return;
    }
    if (!existing && current.lines.length >= MAX_CART_LINES) {
      setBoardNote(text.maxLines);
      return;
    }
    const next = dispatchCart({ type: 'add', product, newSaleId: crypto.randomUUID() });
    flash(product.id);
    const line = next.lines.find((candidate) => candidate.productId === product.id);
    announceCart(text.announceLine, { name: product.name, n: line?.quantity ?? 1 });
  }

  function addFirstMatch(product: Product | undefined) {
    if (!product) {
      setPolite(text.announceNoneFound);
      return;
    }
    addProduct(product);
    setQuery('');
  }

  function changeQuery(next: string) {
    setQuery(next);
    setCategoryId(null);
    const trimmed = next.trim();
    if (trimmed.length >= 2) {
      const needle = trimmed.toLowerCase();
      const found = catalog.products.filter(
        (product) =>
          product.name.toLowerCase().includes(needle) || product.sku.toLowerCase().includes(needle),
      ).length;
      setPolite(
        found > 0 ? formatMessage(text.announceFound, { n: found }) : text.announceNoneFound,
      );
    }
  }

  function setLineQuantity(line: CartLine, requested: number) {
    const maximum = maximumFor(line.productId);
    const hadDiscount = getCart().discount !== null;
    clearTransientNotes();
    if (requested > maximum) {
      setLimit({
        productId: line.productId,
        kind: maximum === MAX_LINE_QUANTITY ? 'maximum' : 'stock',
        available: maximum,
      });
    }
    const next = dispatchCart({
      type: 'setQuantity',
      productId: line.productId,
      quantity: requested,
      stockOnHand: productsById.get(line.productId)?.stockOnHand ?? null,
    });
    setDiscountDropped(hadDiscount && next.discount === null);
    const updated = next.lines.find((candidate) => candidate.productId === line.productId);
    if (requested > maximum) {
      setPolite(
        maximum === MAX_LINE_QUANTITY
          ? text.maxPerProduct
          : formatMessage(text.stockOnly, { n: quantity(maximum) }),
      );
    } else {
      announceCart(text.announceLine, { name: line.name, n: updated?.quantity ?? requested });
    }
  }

  function removeLine(line: CartLine) {
    const before = getCart();
    const index = before.lines.findIndex((candidate) => candidate.productId === line.productId);
    clearTransientNotes();
    const next = dispatchCart({ type: 'remove', productId: line.productId });
    setDiscountDropped(before.discount !== null && next.discount === null && next.lines.length > 0);
    announceCart(text.announceRemoved, { name: line.name });
    const neighbour = next.lines[index] ?? next.lines[index - 1];
    focusLater(neighbour ? decreaseButtonId(neighbour.productId) : SEARCH_INPUT_ID);
    if (next.lines.length === 0) {
      setSlipOpen(false);
    }
  }

  function clearOrder() {
    const before = getCart();
    clearTransientNotes();
    dispatchCart({ type: 'clear' });
    setUndoCart(before);
    setSlipAlert(null);
    setStockFlags({});
    setPolite(text.orderCleared);
    focusLater('kasir-urungkan');
  }

  function undoClear() {
    if (!undoCart) {
      return;
    }
    dispatchCart({ type: 'replace', cart: undoCart });
    setUndoCart(null);
    announceCart(text.announceRestored);
    focusLater(SEARCH_INPUT_ID);
  }

  // ── Discount ─────────────────────────────────────────────────────────────────────────
  function openDiscount() {
    if (mode !== 'pesanan' || cart.lines.length === 0) {
      return;
    }
    setDraft(
      cart.discount
        ? { type: cart.discount.type, digits: String(cart.discount.value) }
        : { type: 'percent', digits: '' },
    );
    setMode('diskon');
    focusLater(() => discountValueRef.current);
  }

  function applyDiscount() {
    if (!draftIsValid || draftValue === null || previewTotals === null) {
      return;
    }
    clearTransientNotes();
    dispatchCart({ type: 'setDiscount', discount: draftValue });
    setPolite(
      formatMessage(text.announceDiscount, {
        label:
          draftValue.type === 'percent'
            ? formatMessage(text.discountPercent, { percent: draftValue.value })
            : text.discount,
        discount: money(previewTotals.discountAmount),
        total: money(previewTotals.totalAmount),
      }),
    );
    setMode('pesanan');
    focusLater(DISCOUNT_CONTROL_ID);
  }

  function removeDiscount() {
    clearTransientNotes();
    dispatchCart({ type: 'setDiscount', discount: null });
    announceCart(text.announceDiscountRemoved);
    focusLater(DISCOUNT_CONTROL_ID);
  }

  // ── Promo (FR-7, FR-56) ───────────────────────────────────────────────────
  function openPromo() {
    if (mode !== 'pesanan' || cart.lines.length === 0 || catalog.activePromos.length === 0) {
      return;
    }
    setPromoDraft(cart.promoId);
    setMode('promo');
    focusLater(() => document.querySelector<HTMLElement>(PROMO_RADIO_SELECTOR));
  }

  /** FR-7, FR-56: applying a promo replaces any discount, which `cartReducer` enforces. */
  function applyPromo() {
    if (promoPreviewTotals === null || draftPromo === undefined) {
      return;
    }
    clearTransientNotes();
    dispatchCart({ type: 'setPromo', promoId: draftPromo.id });
    setPolite(
      formatMessage(text.announcePromo, {
        label: formatMessage(text.promoLabel, { name: draftPromo.name }),
        discount: money(promoPreviewTotals.promoDiscountAmount),
        total: money(promoPreviewTotals.totalAmount),
      }),
    );
    setMode('pesanan');
    focusLater(PROMO_CONTROL_ID);
  }

  function removePromo() {
    clearTransientNotes();
    dispatchCart({ type: 'setPromo', promoId: null });
    setPromoDraft(null);
    announceCart(text.announcePromoRemoved);
    focusLater(PROMO_CONTROL_ID);
  }

  // ── Payment ──────────────────────────────────────────────────────────────────────────
  function backToOrder(focusTarget: string = DISCOUNT_CONTROL_ID) {
    if (saving) {
      return;
    }
    setMode('pesanan');
    setPaymentAlert(null);
    focusLater(focusTarget);
  }

  function openPayment() {
    setMethod('cash');
    setCashDigits('');
    setCashAtMaximum(false);
    setPaymentAlert(null);
    setSlipAlert(null);
    setMode('pembayaran');
    focusLater(() => cashRef.current ?? methodRef.current?.querySelector('input'));
  }

  function changeCashDigits(candidate: string) {
    const digits = normaliseDigits(candidate);
    if (!isAcceptableCash(digits)) {
      setCashAtMaximum(true);
      return;
    }
    setCashAtMaximum(false);
    setCashDigits(digits);
  }

  function changeMethod(next: PaymentMethod) {
    setMethod(next);
    setPaymentAlert(null);
    if (next === 'cash') {
      focusLater(() => cashRef.current);
    }
  }

  function rejectToOrder(alert: SlipAlert) {
    setLimit(null);
    setSlipAlert(alert);
    setMode('pesanan');
    setSlipOpen(true);
    focusLater(SLIP_ALERT_ID);
  }

  function failInPlace(alert: PaymentAlert, retryAfterSeconds: number | null) {
    setPaymentAlert(alert);
    focusLater(PAYMENT_ALERT_ID);
    if (retryAfterSeconds) {
      setWaitUntilRetry(true);
      window.setTimeout(() => setWaitUntilRetry(false), retryAfterSeconds * 1000);
    }
  }

  async function completeSale() {
    const order = getCart();
    if (savingRef.current || order.saleId === null) {
      return;
    }
    savingRef.current = true;
    resetChanges.current = [];
    setSaving(true);
    setPaymentAlert(null);
    const body: CompleteSaleRequest = {
      id: order.saleId,
      // The owner must name the branch; staff send their own, which is what they may do.
      branchId,
      items: order.lines.map((line) => ({
        productId: line.productId,
        quantity: line.quantity,
        unitPriceAmount: line.unitPriceAmount,
      })),
      discount: order.discount,
      // FR-7: one or the other. The schema refuses a body that carries both.
      promo: order.promoId === null ? null : { promoId: order.promoId },
      payment:
        method === 'cash' || totals.totalAmount === 0
          ? { method: 'cash', amountReceived: totals.totalAmount === 0 ? 0 : (received ?? 0) }
          : { method: 'qris_sim' },
      expected: { taxRatePercent: totals.taxRatePercent, totalAmount: totals.totalAmount },
    };
    const result = await callApi<{ sale: Sale }>('POST', '/api/v1/sales', body);
    savingRef.current = false;
    setSaving(false);

    if (result.ok) {
      const sale = result.data.sale;
      dispatchCart({ type: 'clear' });
      clearTransientNotes();
      setStockFlags({});
      setCompleted(sale);
      setMode('selesai');
      setSlipOpen(false);
      setQuery('');
      setPolite(
        sale.payment.method === 'cash'
          ? formatMessage(text.announceSavedCash, {
              total: money(sale.totalAmount),
              change: money(sale.payment.changeAmount),
            })
          : formatMessage(text.announceSavedQris, { total: money(sale.totalAmount) }),
      );
      focusLater(() =>
        Array.from(document.querySelectorAll<HTMLElement>('[data-sale-saved]')).find(
          (element) => element.offsetParent !== null,
        ),
      );
      void loadCatalog(false);
      return;
    }

    const { code, message, fields } = result.error;
    if (result.status === 401) {
      // `callApi` is already moving to the sign-in page; the order stays on this device.
      return;
    }
    if (code === 'insufficient_stock' || code === 'cart_outdated') {
      const previousTax = catalog.tax;
      const fresh = await loadCatalog(true);
      if (!fresh) {
        failInPlace({ message, retry: true }, null);
        return;
      }
      // Flow 7c: every change is listed, also those the reset handler applied a moment ago.
      const changes = [
        ...resetChanges.current,
        ...reconcileOrder(fresh, code === 'insufficient_stock'),
      ];
      resetChanges.current = [];
      const taxChanged =
        fresh.tax.enabled !== previousTax.enabled ||
        (fresh.tax.enabled && fresh.tax.ratePercent !== previousTax.ratePercent);
      const flagged = getCart().lines.filter((line) => {
        const stock = fresh.products.find((product) => product.id === line.productId)?.stockOnHand;
        return stock !== null && stock !== undefined && line.quantity > stock;
      }).length;
      rejectToOrder(
        code === 'insufficient_stock' && flagged > 0
          ? { headline: formatMessage(text.notSavedStock, { n: flagged }), changes }
          : {
              headline: text.notSavedOutdated,
              changes: taxChanged ? [...changes, text.taxChanged] : changes,
            },
      );
      return;
    }
    if (code === 'promo_refused') {
      // FR-56, plan 13.2.6: the promo is dropped, the reason is shown at the top of the
      // panel, the order is otherwise untouched, and the catalogue is reloaded so the panel
      // shows what is still claimable.
      dispatchCart({ type: 'setPromo', promoId: null });
      setPromoDraft(null);
      setPromoRefusal(message);
      await loadCatalog(false);
      setLimit(null);
      setMode('promo');
      setSlipOpen(false);
      focusLater(PROMO_HEADING_ID);
      return;
    }
    if (code === 'validation_failed' && fields) {
      const reason = fields['payment.amountReceived'] ?? fields['discount.value'];
      const known = messages.validation as Record<string, string>;
      failInPlace({ message: (reason && known[reason]) || message, retry: false }, null);
      return;
    }
    if (result.status === 429 || code === 'not_found') {
      failInPlace({ message, retry: false }, result.retryAfterSeconds);
      return;
    }
    // No answer, or a server fault: the same sale id makes the retry safe (flow 7b, 7e).
    failInPlace({ message: text.notConfirmed, retry: true }, null);
  }

  /** The owner leaves this branch: an unsaved order belongs to the branch it was built for. */
  function clearForBranchChange() {
    dispatchCart({ type: 'clear' });
    clearTransientNotes();
    setStockFlags({});
    setSlipAlert(null);
    setCompleted(null);
  }

  function startNewSale() {
    setCompleted(null);
    setMode('pesanan');
    setSlipOpen(false);
    setSlipAlert(null);
    focusLater(SEARCH_INPUT_ID);
  }

  function activateStep() {
    if (performance.now() - stepLabelChangedAt.current < STEP_GUARD_MS) {
      return;
    }
    if (step.reason !== null || saving) {
      if (step.reason) {
        setPolite(step.reason);
      }
      return;
    }
    if (mode === 'pesanan') {
      openPayment();
    } else if (mode === 'diskon') {
      applyDiscount();
    } else if (mode === 'promo') {
      applyPromo();
    } else if (mode === 'pembayaran') {
      void completeSale();
    } else {
      startNewSale();
    }
  }

  // ── Keyboard: function keys only, so no single-character shortcut exists (WCAG 2.1.4) ─
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'F2' && (mode === 'pesanan' || mode === 'selesai')) {
      event.preventDefault();
      setSlipOpen(false);
      focusLater(SEARCH_INPUT_ID);
    } else if (event.key === 'F4' && mode === 'pesanan') {
      event.preventDefault();
      openDiscount();
    } else if (event.key === 'F6' && mode === 'pesanan') {
      event.preventDefault();
      openPromo();
    } else if (event.key === 'F9') {
      event.preventDefault();
      activateStep();
    } else if (event.key === 'Enter' && mode === 'selesai') {
      const target = event.target as HTMLElement;
      if (target === document.body || target.hasAttribute('data-sale-saved')) {
        event.preventDefault();
        activateStep();
      }
    } else if (
      event.key === 'Escape' &&
      (mode === 'diskon' || mode === 'promo' || mode === 'pembayaran')
    ) {
      event.preventDefault();
      backToOrder(
        mode === 'diskon'
          ? DISCOUNT_CONTROL_ID
          : mode === 'promo'
            ? PROMO_CONTROL_ID
            : SEARCH_INPUT_ID,
      );
    }
  });
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return {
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
  };
}

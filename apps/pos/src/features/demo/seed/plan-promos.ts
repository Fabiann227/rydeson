import { formatDate, type Locale } from '@/domain/format';
import type { PromoRule } from '@/domain/promo';
import { calculateSale, quickCashAmounts, type TaxSetting } from '@/domain/sale';
import { addDays, type BusinessDate } from '@/domain/time';
import { getMessages, formatMessage } from '@/messages';
import { SEED_BRANCHES, seedBranchByCode } from './branches';
import { createRandom, deterministicUuid } from './random';
import type { SeedOutboxMessage } from './plan-cash';
import type { SeedSale } from './generate';

/**
 * DEMO DATA. The promos of the fictional coffee shop, their claims across the 60-day history,
 * and the one outbox message the promo that filled up produced (FR-55 to FR-57).
 *
 * Every name and every set of terms is invented. No real promotion, hashtag, account or
 * campaign is referred to, and nothing here is or ever will be published: the owner copies
 * the caption and posts it themselves (ADR 0009, integration 3).
 *
 * Pure and deterministic: the plan is derived from the generated sales, which are themselves
 * deterministic per branch and business date, so a reset reproduces the same claims on the
 * same sales.
 */

type PromoDefinition = {
  key: string;
  name: string;
  terms: string;
  rule: PromoRule;
  /** Business dates relative to today; positive is in the past. */
  startsDaysAgo: number;
  endsDaysAgo: number;
  branchCodes: string[];
  maxClaims: number;
  isActive: boolean;
  /**
   * How many of the eligible sales claim it, as a share. The maximum is still the maximum:
   * the walk stops at `maxClaims`, which is how the promo that fills up fills up exactly.
   */
  claimRate: number;
};

/**
 * Five promos, so the owner's table shows each of its five status words at once:
 * finished with claims, running today across two branches, not started, at its limit, and
 * deactivated with claims — the last of which is also the state FR-55 freezes.
 *
 * Architecture 11.1 asked for the first four. The fifth is this build's addition, because
 * "Nonaktif" is a word the table can print and a state the form behaves differently in, and a
 * demo that cannot show it leaves a reader guessing.
 */
const PROMO_DEFINITIONS: PromoDefinition[] = [
  {
    key: 'kopi-pagi',
    name: 'Promo Kopi Pagi (Demo)',
    terms:
      'Potongan 15% untuk semua minuman kopi, setiap hari pukul 07.00-10.00 WIB. Satu potongan per transaksi. Tidak bisa digabung dengan diskon lain. Berlaku di Cabang Dago dan Cabang Buah Batu.',
    rule: { type: 'percent', value: 15 },
    startsDaysAgo: 55,
    endsDaysAgo: 40,
    branchCodes: ['DAG', 'BBT'],
    maxClaims: 400,
    isActive: true,
    claimRate: 0.11,
  },
  {
    key: 'akhir-pekan',
    name: 'Promo Akhir Pekan (Demo)',
    terms:
      'Potongan Rp 5.000 untuk pembelian minimal dua minuman. Tunjukkan unggahan Instagram kami di kasir. Satu potongan per transaksi, selama persediaan masih ada.',
    rule: { type: 'amount', value: 5_000 },
    startsDaysAgo: 6,
    endsDaysAgo: -6,
    branchCodes: ['DAG', 'ANT'],
    maxClaims: 500,
    isActive: true,
    claimRate: 0.22,
  },
  {
    key: 'pelajar',
    name: 'Promo Pelajar (Demo)',
    terms:
      'Potongan 10% untuk pelajar dan mahasiswa dengan kartu pelajar yang masih berlaku. Berlaku Senin sampai Jumat di Cabang Buah Batu. Satu potongan per transaksi.',
    rule: { type: 'percent', value: 10 },
    startsDaysAgo: -3,
    endsDaysAgo: -17,
    branchCodes: ['BBT'],
    maxClaims: 300,
    isActive: true,
    claimRate: 0,
  },
  {
    key: 'botol-kedua',
    name: 'Promo Botol Kedua (Demo)',
    terms:
      'Potongan Rp 3.000 untuk pembelian botol kedua di hari yang sama. Terbatas untuk 60 klaim pertama di seluruh cabang yang ikut. Satu potongan per transaksi.',
    rule: { type: 'amount', value: 3_000 },
    startsDaysAgo: 20,
    endsDaysAgo: 5,
    branchCodes: ['BBT', 'ANT'],
    maxClaims: 60,
    isActive: true,
    claimRate: 0.2,
  },
  {
    key: 'hujan-sore',
    name: 'Promo Hujan Sore (Demo)',
    terms:
      'Potongan Rp 4.000 untuk minuman panas setiap hari pukul 15.00-18.00 WIB. Dihentikan lebih awal oleh pemilik. Klaim yang sudah tercatat tetap berlaku.',
    rule: { type: 'amount', value: 4_000 },
    startsDaysAgo: 34,
    endsDaysAgo: 24,
    branchCodes: ['DAG'],
    maxClaims: 200,
    isActive: false,
    claimRate: 0.08,
  },
];

export type SeedPromo = {
  id: string;
  name: string;
  terms: string;
  rule: PromoRule;
  startsOn: BusinessDate;
  endsOn: BusinessDate;
  maxClaims: number;
  isActive: boolean;
  createdAt: number;
};

export type SeedPromoBranch = { promoId: string; branchId: string };

export type SeedPromoClaim = {
  promoId: string;
  branchId: string;
  saleId: string;
  userId: string;
  discountAmount: number;
  createdAt: number;
};

export type PromoPlan = {
  promos: SeedPromo[];
  promoBranches: SeedPromoBranch[];
  claims: SeedPromoClaim[];
  messages: SeedOutboxMessage[];
  /** The sales the claims belong to, recomputed with the promo in place of any discount. */
  sales: SeedSale[];
};

type PromoPlanInput = {
  today: BusinessDate;
  /** The instant the seed represents; nothing after it exists yet. */
  now: number;
  sales: SeedSale[];
  branchTax: Map<string, TaxSetting>;
  locale: Locale;
};

/**
 * FR-7: a sale carries a promo **or** a discount, never both, so a sale chosen for a claim
 * loses its discount and is recomputed from the promo rule. Everything downstream of the
 * total is recomputed with it: the tax base, the cash received and the change.
 *
 * A total of 0 — a rupiah promo that swallows the whole subtotal — must be paid in cash with
 * nothing received, which is what `sales_payment_check` requires and `validatePayment` says.
 */
function applyPromoToSale(
  sale: SeedSale,
  promoId: string,
  rule: PromoRule,
  tax: TaxSetting,
  random: { pick<T>(items: readonly T[]): T },
): { sale: SeedSale; discountAmount: number } {
  const totals = calculateSale({
    lines: sale.items.map((item) => ({
      unitPriceAmount: item.product.priceAmount,
      quantity: item.quantity,
    })),
    reduction: { kind: 'promo', promoId, rule },
    tax,
  });
  const paysCash = sale.paymentMethod === 'cash' || totals.totalAmount === 0;
  const amountReceived =
    totals.totalAmount === 0
      ? 0
      : paysCash
        ? random.pick(quickCashAmounts(totals.totalAmount))
        : totals.totalAmount;
  return {
    sale: {
      ...sale,
      discount: null,
      discountAmount: 0,
      promoId,
      promoDiscountAmount: totals.promoDiscountAmount,
      taxRatePercent: totals.taxRatePercent,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      paymentMethod: paysCash ? 'cash' : sale.paymentMethod,
      amountReceived,
      changeAmount: amountReceived - totals.totalAmount,
      items: sale.items.map((item, index) => ({
        ...item,
        lineTotalAmount: totals.lineTotals[index],
      })),
    },
    discountAmount: totals.promoDiscountAmount,
  };
}

/** "Pemilik" / "Owner": a role, never a telephone number (NFR-7). */
function limitReachedMessage(
  promo: SeedPromo,
  branchName: string,
  businessDate: BusinessDate,
  locale: Locale,
  createdAt: number,
): SeedOutboxMessage {
  const text = getMessages(locale).outbox;
  return {
    event: 'promo_limit_reached',
    branchId: null,
    recipientRole: 'owner',
    recipientLabel: text.recipientOwner,
    locale,
    messageText: formatMessage(text.promoLimitReached, {
      promo: promo.name,
      claims: promo.maxClaims,
      branch: branchName,
      date: formatDate(businessDate, locale),
    }),
    referenceKind: 'promo',
    referenceId: promo.id,
    createdAt,
  };
}

/**
 * Builds the promos, their branch sets, their claims and the sales those claims changed.
 *
 * The walk is in sale order — business date, then completion instant — so the claim that
 * reaches a promo's maximum is the one that would really have reached it, and the outbox
 * message it produces carries that sale's branch and date. One sale carries at most one
 * claim: a sale already taken by an earlier promo is skipped, which is what
 * `promo_claims_sale_id_unique` enforces in the database.
 */
export function planPromos(input: PromoPlanInput): PromoPlan {
  const promos: SeedPromo[] = [];
  const promoBranches: SeedPromoBranch[] = [];
  const claims: SeedPromoClaim[] = [];
  const messages: SeedOutboxMessage[] = [];
  const changedSales = new Map<string, SeedSale>();
  const takenSaleIds = new Set<string>();
  const branchNames = new Map(SEED_BRANCHES.map((branch) => [branch.id, branch.name]));

  const ordered = [...input.sales].sort(
    (a, b) => a.completedAt - b.completedAt || a.saleNumber.localeCompare(b.saleNumber),
  );

  for (const definition of PROMO_DEFINITIONS) {
    const id = deterministicUuid(`promo:${definition.key}`);
    const startsOn = addDays(input.today, -definition.startsDaysAgo);
    const endsOn = addDays(input.today, -definition.endsDaysAgo);
    const branchIds = definition.branchCodes.map((code) => seedBranchByCode(code).id);
    const promo: SeedPromo = {
      id,
      name: definition.name,
      terms: definition.terms,
      rule: definition.rule,
      startsOn,
      endsOn,
      maxClaims: definition.maxClaims,
      isActive: definition.isActive,
      // Created the day before it starts, at 09.00 WIB, and never after the seed instant.
      createdAt: Math.min(input.now, new Date(`${startsOn}T02:00:00.000Z`).getTime()),
    };
    promos.push(promo);
    promoBranches.push(...branchIds.map((branchId) => ({ promoId: id, branchId })));

    if (definition.claimRate <= 0) {
      continue;
    }
    const random = createRandom(`promo:${definition.key}`);
    let used = 0;
    for (const sale of ordered) {
      if (used >= definition.maxClaims) {
        break;
      }
      if (
        takenSaleIds.has(sale.id) ||
        !branchIds.includes(sale.branchId) ||
        sale.businessDate < startsOn ||
        sale.businessDate > endsOn ||
        random.next() >= definition.claimRate
      ) {
        continue;
      }
      const tax = input.branchTax.get(sale.branchId) ?? { enabled: false, ratePercent: 11 };
      const applied = applyPromoToSale(
        changedSales.get(sale.id) ?? sale,
        promo.id,
        promo.rule,
        tax,
        random,
      );
      changedSales.set(sale.id, applied.sale);
      takenSaleIds.add(sale.id);
      used += 1;
      claims.push({
        promoId: id,
        branchId: sale.branchId,
        saleId: sale.id,
        userId: sale.completedById,
        discountAmount: applied.discountAmount,
        createdAt: sale.completedAt,
      });
      if (used === definition.maxClaims) {
        messages.push(
          limitReachedMessage(
            promo,
            branchNames.get(sale.branchId) ?? '',
            sale.businessDate,
            input.locale,
            sale.completedAt,
          ),
        );
      }
    }
  }

  return {
    promos,
    promoBranches,
    claims,
    messages,
    sales: input.sales.map((sale) => changedSales.get(sale.id) ?? sale),
  };
}

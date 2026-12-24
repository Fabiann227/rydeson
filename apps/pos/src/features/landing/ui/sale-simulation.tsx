'use client';

import { useState } from 'react';
import { money } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { businessDateOf } from '@/domain/time';
import { formatMessage } from '@/messages';
import {
  addProduct,
  branchByCode,
  branchSummaries,
  chooseBranch,
  clearOrder,
  completeSale,
  initialSimulation,
  orderTotals,
  productBySku,
  removeOne,
  type SimulationState,
} from '../simulation';
import { SimulatedDashboard } from './simulated-dashboard';
import { SimulatedTill } from './simulated-till';

export const SIMULATED_DASHBOARD_ID = 'dasbor-simulasi';

/**
 * The landing page's one interactive moment (04-ui-plan.md, 13.30): a branch till beside the
 * owner's dashboard. Paying on the left files the sale on the right, in the row of the branch
 * that sold it. Everything happens in this component's state; nothing is sent or stored.
 *
 * Server-rendered in its starting state, so without script it reads as a picture of the two
 * screens with an empty order and an empty day.
 */
export function SaleSimulation() {
  const messages = useMessages().landing;
  const [state, setState] = useState<SimulationState>(initialSimulation);
  const [savedNumber, setSavedNumber] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  function apply(next: SimulationState, message: string, saved: string | null = null) {
    setState(next);
    setSavedNumber(saved);
    setAnnouncement(message);
  }

  function totalOf(next: SimulationState): string {
    return money(orderTotals(next).totalAmount);
  }

  function add(sku: string) {
    const next = addProduct(state, sku);
    const name = productBySku(sku).name;
    apply(next, formatMessage(messages.simAnnounceAdded, { name, total: totalOf(next) }));
  }

  function remove(sku: string) {
    const next = removeOne(state, sku);
    const name = productBySku(sku).name;
    apply(next, formatMessage(messages.simAnnounceRemoved, { name, total: totalOf(next) }));
  }

  function pay() {
    const next = completeSale(state, businessDateOf(new Date()));
    if (next === state) {
      return;
    }
    const sale = next.sales[0];
    const row = branchSummaries(next).find((summary) => summary.branch.code === sale.branchCode);
    const message = formatMessage(messages.simAnnounceSaved, {
      number: sale.number,
      branch: branchByCode(sale.branchCode).name,
      amount: money(row?.netSalesAmount ?? 0),
      count: row?.saleCount ?? 0,
    });
    apply(next, message, sale.number);
  }

  return (
    <>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <SimulatedTill
          className="lg:col-span-5"
          state={state}
          savedNumber={savedNumber}
          dashboardId={SIMULATED_DASHBOARD_ID}
          onChooseBranch={(code) => apply(chooseBranch(state, code), '')}
          onAdd={add}
          onRemoveOne={remove}
          onClear={() => apply(clearOrder(state), messages.simAnnounceCleared)}
          onPay={pay}
        />
        <SimulatedDashboard
          className="lg:col-span-7"
          id={SIMULATED_DASHBOARD_ID}
          state={state}
          onRestart={() => apply(initialSimulation(), messages.simAnnounceRestarted)}
        />
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </>
  );
}

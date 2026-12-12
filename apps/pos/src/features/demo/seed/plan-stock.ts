/**
 * Solves the quantities of a product's stock-ins, working backwards from the stock it
 * must have at the end.
 *
 * Given: the fixed movements (sales, voids, adjustments), the delivery times, and the
 * final stock. Wanted: a quantity of at least 1 for each delivery such that the running
 * balance never drops below zero and ends exactly on the final stock.
 *
 * Each delivery opens an interval that lasts until the next one. Going from the last
 * interval to the first, the balance right after a delivery must be the balance needed at
 * the interval's end plus what the interval consumes. The stock left just before a
 * delivery is free to choose, so it takes a small buffer. A delivery that cannot be at
 * least 1 is dropped and its interval merged into the previous one.
 */
export type StockEvent = { at: number; delta: number };

export type StockPlan = {
  stockIns: { at: number; quantity: number }[];
  /**
   * Stock to count off at the very end. Only non-zero when stock came back (a void, an
   * upward adjustment) after the last interval's lowest point, so that reaching the
   * final figure needs a closing stock-count adjustment.
   */
  correction: number;
};

type Interval = { consumption: number; drawdown: number };

function measureIntervals(events: StockEvent[], times: number[]): Interval[] {
  return times.map((start, index) => {
    const end = index + 1 < times.length ? times[index + 1] : Number.POSITIVE_INFINITY;
    let sum = 0;
    let lowest = 0;
    for (const event of events) {
      // Anything before the first delivery belongs to the first interval.
      const inInterval = (index === 0 || event.at >= start) && event.at < end;
      if (inInterval) {
        sum += event.delta;
        lowest = Math.min(lowest, sum);
      }
    }
    return { consumption: -sum, drawdown: -lowest };
  });
}

type Attempt =
  { solved: true; quantities: number[]; correction: number } | { solved: false; dropIndex: number };

function attempt(intervals: Interval[], finalStock: number, buffer: () => number): Attempt {
  const quantities = intervals.map(() => 0);
  let neededAtEnd = finalStock;
  let correction = 0;

  for (let index = intervals.length - 1; index >= 0; index -= 1) {
    const { consumption, drawdown } = intervals[index];
    let afterDelivery = neededAtEnd + consumption;
    if (afterDelivery < drawdown) {
      correction = drawdown - afterDelivery;
      afterDelivery = drawdown;
    }
    if (index === 0) {
      quantities[0] = afterDelivery;
      break;
    }
    const previous = intervals[index - 1];
    const leastBefore = Math.max(0, previous.drawdown - previous.consumption);
    const mostBefore = afterDelivery - 1;
    if (mostBefore < leastBefore) {
      return { solved: false, dropIndex: index };
    }
    const before = Math.min(Math.max(buffer(), leastBefore), mostBefore);
    quantities[index] = afterDelivery - before;
    neededAtEnd = before;
  }
  return { solved: true, quantities, correction };
}

export function planStockIns(input: {
  events: StockEvent[];
  /** Ascending; the first is the opening delivery. */
  stockInTimes: number[];
  finalStock: number;
  bufferBeforeStockIn: () => number;
}): StockPlan {
  const times = [...input.stockInTimes];
  for (;;) {
    const result = attempt(
      measureIntervals(input.events, times),
      input.finalStock,
      input.bufferBeforeStockIn,
    );
    if (result.solved) {
      return {
        stockIns: times
          .map((at, index) => ({ at, quantity: result.quantities[index] }))
          .filter((stockIn) => stockIn.quantity > 0),
        correction: result.correction,
      };
    }
    times.splice(result.dropIndex, 1);
  }
}

/**
 * One staff member on their own database connection. Opens the shared SQLite file, waits for
 * the starting signal, records one expense paid from petty cash at one branch with the real
 * `recordExpense`, and reports the outcome. Used by `src/test/concurrency.test.ts` for
 * invariant C, the third of the three balances architecture 6.5 guards the same way.
 */
import { register } from 'node:module';
import { parentPort, workerData } from 'node:worker_threads';

register('./ts-loader.mjs', import.meta.url);

const { openDatabase, closeDatabase, getDb } = await import('@/db/client');
const { recordExpense } = await import('@/features/cash/service');
const { DomainError } = await import('@/domain/errors');
const { loadActor } = await import('@/lib/actor');

openDatabase(workerData.databasePath, { deleteExisting: false });
const clock = { now: () => new Date(workerData.nowMs) };
const actor = loadActor(getDb(), {
  userId: workerData.userId,
  role: workerData.role,
  issuedAt: workerData.nowMs,
  refreshedAt: workerData.nowMs,
});

parentPort.on('message', () => {
  let outcome;
  try {
    const { expense } = recordExpense(workerData.input, workerData.branchId, actor, clock);
    outcome = { ok: true, expenseId: expense.expense.id, amount: expense.expense.amount };
  } catch (error) {
    if (!(error instanceof DomainError)) {
      throw error;
    }
    outcome = { ok: false, code: error.code };
  }
  closeDatabase();
  parentPort.postMessage(outcome);
  parentPort.close();
});

parentPort.postMessage('ready');

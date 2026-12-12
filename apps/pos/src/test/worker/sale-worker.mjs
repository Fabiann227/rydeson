/**
 * One staff member on their own database connection. Opens the shared SQLite file, waits for
 * the starting signal, completes one sale at one branch with the real `completeSale`, and
 * reports the outcome. Used by `src/test/concurrency.test.ts`.
 */
import { register } from 'node:module';
import { parentPort, workerData } from 'node:worker_threads';

register('./ts-loader.mjs', import.meta.url);

const { openDatabase, closeDatabase, getDb } = await import('@/db/client');
const { completeSale } = await import('@/features/checkout/service');
const { DomainError } = await import('@/domain/errors');
const { loadActor } = await import('@/lib/actor');

openDatabase(workerData.databasePath, { deleteExisting: false });
const clock = { now: () => new Date(workerData.nowMs) };
// The actor is loaded from the database on every request, as a real one would be (ADR 0010).
const actor = loadActor(getDb(), {
  userId: workerData.userId,
  role: workerData.role,
  issuedAt: workerData.nowMs,
  refreshedAt: workerData.nowMs,
});

parentPort.on('message', () => {
  let outcome;
  try {
    const { sale, replayed } = completeSale(
      workerData.input,
      workerData.branchId,
      actor,
      workerData.locale ?? 'id',
      clock,
    );
    outcome = {
      ok: true,
      saleId: sale.id,
      saleNumber: sale.saleNumber,
      replayed,
      promoId: sale.promo?.id ?? null,
    };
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

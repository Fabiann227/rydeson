import 'server-only';
import bcrypt from 'bcryptjs';
import { getDb } from '@/db/client';
import { DomainError } from '@/domain/errors';
import { processSingleton } from '@/lib/globals';
import { consumeGlobalSignInLimit } from '@/lib/rate-limit';
import type { SessionActor } from '@/lib/session';
import { DEMO_ACCOUNT_LIST, landingPathFor } from './demo-accounts';
import { findUserBySignInName } from './repository';
import type { SignInRequest, SignInResponse } from './schema';

/**
 * Work factor of the seeded hashes (lowered to 10 by QA finding M-2). The passwords are
 * public (README), so the hash protects nothing; a higher cost would only make each sign-in
 * attempt dearer for the server's only thread.
 */
export const BCRYPT_COST = 10;

/** Compared against when the name is unknown, so both failures take the same time. */
const decoyHash = processSingleton<string>('decoyPasswordHash');
const seededHashes = processSingleton<Record<string, string>>('seededPasswordHashes');

export async function getDecoyHash(): Promise<string> {
  let hash = decoyHash.get();
  if (!hash) {
    hash = await bcrypt.hash(crypto.randomUUID(), BCRYPT_COST);
    decoyHash.set(hash);
  }
  return hash;
}

/**
 * The bcrypt hashes of the five seeded accounts, by user id. Computed once per process,
 * outside any transaction, because the seed inserts `users` rows inside the reset's
 * synchronous transaction and bcrypt is asynchronous.
 */
export async function seededPasswordHashes(): Promise<Record<string, string>> {
  let hashes = seededHashes.get();
  if (!hashes) {
    const entries = await Promise.all(
      DEMO_ACCOUNT_LIST.map(
        async (account) => [account.id, await bcrypt.hash(account.password, BCRYPT_COST)] as const,
      ),
    );
    hashes = Object.fromEntries(entries);
    seededHashes.set(hashes);
  }
  await getDecoyHash();
  return hashes;
}

/**
 * Hashes one visitor-chosen password for a staff account the owner creates. Called before the
 * transaction opens, for the same reason as above.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/**
 * An unknown sign-in name and a wrong password are indistinguishable: a hash comparison
 * always runs and the same error is raised. The limit shared by all clients is counted first,
 * so an attempt over it costs no hash.
 *
 * An inactive account, and an account whose branch is inactive, are refused here as well as
 * by `loadActor` on every later request (FR-38, FR-40).
 */
export async function signIn(
  credentials: SignInRequest,
): Promise<{ actor: SessionActor; response: SignInResponse }> {
  await consumeGlobalSignInLimit();
  const user = findUserBySignInName(getDb(), credentials.signInName);
  const passwordMatches = await bcrypt.compare(
    credentials.password,
    user?.passwordHash ?? (await getDecoyHash()),
  );
  if (!user || !passwordMatches) {
    throw new DomainError('invalid_credentials');
  }
  if (!user.isActive || (user.role === 'staff' && !user.branchIsActive)) {
    throw new DomainError('invalid_credentials');
  }
  return {
    actor: { userId: user.id, role: user.role },
    response: {
      role: user.role,
      displayName: user.displayName,
      branch:
        user.branchId && user.branchName && user.branchCode
          ? { id: user.branchId, code: user.branchCode, name: user.branchName }
          : null,
      redirectTo: landingPathFor(user.role),
    },
  };
}

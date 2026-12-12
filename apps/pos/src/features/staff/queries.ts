import 'server-only';
import { readTransaction } from '@/db/client';
import { DomainError } from '@/domain/errors';
import { findAccount, listAccounts } from './repository';
import type { StaffAccount, StaffAccountList } from './schema';
import { MAX_ACCOUNTS } from './service';

/** Every account, the owner's included, without a password hash (FR-40). Owner only. */
export function listStaffAccounts(): StaffAccountList {
  return readTransaction((tx) => ({
    accounts: listAccounts(tx),
    limits: { maxAccounts: MAX_ACCOUNTS },
  }));
}

export function getStaffAccount(userId: string): StaffAccount {
  const account = readTransaction((tx) => findAccount(tx, userId));
  if (!account) {
    throw new DomainError('not_found');
  }
  return account;
}

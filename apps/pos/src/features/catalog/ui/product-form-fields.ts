import type { Messages } from '@/messages';

/** The fields of the product form that the server can answer about, and their element ids. */
export type Field =
  'name' | 'sku' | 'categoryId' | 'priceAmount' | 'hppAmount' | 'lowStockThreshold';

export type FieldErrors = Partial<Record<Field, string>>;

/** Focus order after a refusal: the first invalid field in the form's own order. */
export const FIELD_ORDER: Field[] = [
  'name',
  'sku',
  'categoryId',
  'priceAmount',
  'hppAmount',
  'lowStockThreshold',
];

export const FIELD_IDS: Record<Field, string> = {
  name: 'produk-nama',
  sku: 'produk-sku',
  categoryId: 'produk-kategori',
  priceAmount: 'produk-harga',
  hppAmount: 'produk-hpp',
  lowStockThreshold: 'produk-batas',
};

/** The sentence for a field's reason code: the plan's wording per field, else the general one. */
export function fieldMessage(field: Field, reason: string, messages: Messages): string {
  const text = messages.products;
  const general = messages.validation as Record<string, string>;
  if (field === 'name') {
    return reason === 'invalid_characters' ? text.errorNameCharacters : text.errorNameLength;
  }
  if (field === 'sku') {
    return reason === 'sku_taken' ? general.sku_taken : text.errorSku;
  }
  if (field === 'categoryId') {
    return text.errorCategory;
  }
  if (field === 'priceAmount') {
    return text.errorPrice;
  }
  if (field === 'hppAmount') {
    return text.errorHpp;
  }
  return reason === 'not_applicable' ? general.not_applicable : text.errorThreshold;
}

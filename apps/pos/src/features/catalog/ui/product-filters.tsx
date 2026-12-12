import type { Messages } from '@/messages';
import type { CategoryWithCount } from '../schema';

/**
 * The Master Produk toolbar (04-ui-plan.md, 13.12): a search field and three selects, in a
 * `GET` form, so every filter is in the URL and the screen needs no client JavaScript.
 */
export function ProductFilters({
  filters,
  categories,
  messages,
}: {
  filters: { q?: string; kategori?: string; status?: string; lacak?: string };
  categories: CategoryWithCount[];
  messages: Messages;
}) {
  const text = messages.products;
  const select = (
    id: string,
    name: string,
    label: string,
    value: string | undefined,
    options: { value: string; label: string }[],
  ) => (
    <div className="min-w-0 flex-1 basis-32 md:flex-none">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <select id={id} name={name} defaultValue={value ?? ''} className="field-input">
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <form
      action="/produk"
      method="get"
      aria-label={text.filters}
      className="flex flex-wrap items-end gap-3"
    >
      <div className="min-w-0 flex-1 basis-full md:basis-48">
        <label htmlFor="produk-cari" className="mb-1 block text-sm font-semibold">
          {text.searchLabel}
        </label>
        <input
          id="produk-cari"
          type="search"
          name="q"
          defaultValue={filters.q}
          autoComplete="off"
          className="field-input"
        />
      </div>
      {select('produk-saring-kategori', 'kategori', text.category, filters.kategori, [
        { value: '', label: text.allCategories },
        ...categories.map((category) => ({ value: category.id, label: category.name })),
      ])}
      {select('produk-saring-status', 'status', messages.common.status, filters.status, [
        { value: '', label: text.statusAll },
        { value: 'aktif', label: text.active },
        { value: 'nonaktif', label: text.inactive },
      ])}
      {select('produk-saring-lacak', 'lacak', text.trackLabel, filters.lacak, [
        { value: '', label: text.trackAll },
        { value: 'dilacak', label: text.tracked },
        { value: 'tidak-dilacak', label: text.untrackedFilter },
      ])}
      <button type="submit" className="btn btn-outline">
        {messages.common.show}
      </button>
    </form>
  );
}

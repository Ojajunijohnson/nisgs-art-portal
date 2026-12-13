import type { PostgrestError } from "@supabase/supabase-js";

// Supabase returns at most 1,000 rows per request by default. This fetches a
// whole list in batches so long lists aren't silently cut off.
//
// `page` must build the query for rows `from`..`to` (inclusive) with `.range()`,
// and order by something unique (add `.order("id")` last) so batches don't
// overlap or skip rows.
export const PAGE_SIZE = 1000;

type PageResult<T> = { data: T[] | null; error: PostgrestError | null };

export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>
): Promise<{ data: T[]; error: PostgrestError | null }> {
  const rows: T[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) return { data: rows, error };

    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return { data: rows, error: null };
  }
}

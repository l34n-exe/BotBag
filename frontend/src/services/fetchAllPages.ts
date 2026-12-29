export const QUERY_PAGE_SIZE = 500

export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const records: T[] = []

  for (let from = 0; ; from += QUERY_PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + QUERY_PAGE_SIZE - 1)
    if (error) throw error
    if (data === null) throw new Error('La consulta paginada no devolvió datos.')

    records.push(...data)
    if (data.length < QUERY_PAGE_SIZE) return records
  }
}

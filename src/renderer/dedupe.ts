/**
 * Removes duplicate rows from a list based on `sameAs` relationships.
 * When both a row and its `sameAs` partner are in the list, keeps only one:
 * - If the partner's category is visible, drops this row (the partner stays).
 * - Otherwise, keeps this row (so the pickup is shown exactly once).
 *
 * @param rows The rows to deduplicate.
 * @param isVisible A function that returns true if a category id is visible.
 * @returns The filtered list with duplicates removed.
 */
export function dedupeSameAs<T extends { id: string; sameAs?: string }>(
  rows: T[],
  isVisible: (categoryId: string) => boolean
): T[] {
  const idsInList = new Set(rows.map(r => r.id));
  const sameAsMap = new Map(rows.filter(r => r.sameAs).map(r => [r.sameAs!, r.id]));

  return rows.filter(row => {
    // If this row has sameAs and the partner is in the list, keep only if partner's category is hidden.
    if (row.sameAs && idsInList.has(row.sameAs)) {
      const partnerCategoryId = row.sameAs.split('.')[0];
      return !isVisible(partnerCategoryId);
    }
    // If another row has sameAs pointing to this row, keep only if this category is visible.
    if (sameAsMap.has(row.id)) {
      const myCategoryId = row.id.split('.')[0];
      return isVisible(myCategoryId);
    }
    return true;
  });
}

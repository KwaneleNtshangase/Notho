/** Retry only when the primary insert could not run because a column was
 * absent. A transport, authorization or unknown error is not proof that no row
 * was committed; retrying it automatically can duplicate a transaction. */
type InsertResult = { error: { code?: string | null } | null };

export async function insertBudgetEntry<T extends InsertResult>(
  insert: () => PromiseLike<T>,
  insertLegacy?: () => PromiseLike<T>,
): Promise<T> {
  const result = await insert();
  const code = result.error?.code;
  if (insertLegacy && (code === "42703" || code === "PGRST204")) {
    return await insertLegacy();
  }
  return result;
}

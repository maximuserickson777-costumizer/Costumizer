/** Offer a budget the first time an item is added to a cosplay that has none. */
export function shouldPromptBudget(budget: number | null, itemCountBefore: number, dismissed: boolean): boolean {
  return budget === null && itemCountBefore === 0 && !dismissed
}

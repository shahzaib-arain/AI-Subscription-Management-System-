export const USD_TO_PKR = 278.5;

/**
 * Formats an amount cleanly for the Pakistani market without the "PKR" label (e.g. "Rs. 5,570").
 */
export function formatPkr(amount: number | null | undefined, showDecimals = false): string {
  const val = Number.isFinite(amount as number) ? (amount as number) : 0;
  return `Rs. ${val.toLocaleString("en-US", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}

/**
 * Formats an amount with the explicit "PKR" label (used only on subscription detail header).
 */
export function formatPkrLabel(amount: number | null | undefined, showDecimals = false): string {
  const val = Number.isFinite(amount as number) ? (amount as number) : 0;
  return `PKR ${val.toLocaleString("en-US", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}

/**
 * Formats a USD reference price (e.g. "$20.00") alongside PKR.
 */
export function formatUsd(amount: number | null | undefined): string {
  const val = Number.isFinite(amount as number) ? (amount as number) : 0;
  return `$${val.toFixed(2)}`;
}

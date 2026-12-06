/**
 * Whether the family asked for a purchase on the tab.
 * Cash phrasing stays on pay_merchant. A tab request uses open_tab,
 * which sends payAsAgentWithItem with useCredit so Checkout calls drawForAgent.
 */
export function tabPurchaseRequested(text: string): boolean {
  const t = text.toLowerCase()
  if (/\b(not on the tab|don't put|do not put|dont put|without (a |the )?tab|no tab|pay cash|from (the |my )?balance|sin cr[eé]dito)\b/.test(t)) {
    return false
  }
  if (/\b(on the tab|on my tab|on a tab|put it on the tab|put this on the tab|use the tab|open a tab|charge it|on credit)\b/.test(t)) {
    return true
  }
  return /(en la cuenta|a la cuenta|fialo|fíalo|fiado|ponlo en la cuenta|usa el cr[eé]dito|c[aá]rgalo)/.test(t)
}

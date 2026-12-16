// Pure aggregation for the EO-Guide widget: classify appfigures products into
// yearly/monthly plans by name and sum their active subscriptions.

export function classifyProducts(products) {
  const yearlyIds = []
  const monthlyIds = []
  for (const [pid, p] of Object.entries(products || {})) {
    const name = p?.name || ''
    if (/yearly/i.test(name)) yearlyIds.push(pid)
    else if (/monthly/i.test(name)) monthlyIds.push(pid)
  }
  return { yearlyIds, monthlyIds }
}

// all_active_subscriptions = paying + in trial. active_subscriptions is not
// used: appfigures counts Google Play free-trial phases there but Apple's not.
export function sumActiveSubscriptions(subs, ids) {
  let total = 0
  for (const id of ids) total += Number(subs?.[id]?.all_active_subscriptions || 0)
  return total
}

// Change of all active subscriptions over 7 days, from a group_by=product,date
// report. Stores publish with a lag (trailing all-zero days), so each product
// is measured from its own last day that has data.
export function sumNetChange(series, ids) {
  let total = 0
  for (const id of ids) {
    const days = series?.[id] || {}
    const counts = Object.keys(days)
      .sort()
      .map((d) => Number(days[d].all_active_subscriptions || 0))
    let last = counts.length - 1
    while (last >= 0 && counts[last] === 0) last--
    if (last >= 0) total += counts[last] - counts[Math.max(last - 7, 0)]
  }
  return total
}

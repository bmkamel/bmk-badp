// Quota governor — pure, deterministic throttle that keeps parallel
// self-development inside the free provider quotas at zero cost.
//
// The loop targets a wide beehive (e.g. 10 lanes) on a tight cadence, which can
// burst far past the free daily caps. This governor decides how many lanes to
// actually launch this tick from the free budget that remains, and which
// provider each launched lane uses. It never commits a lane it cannot fund, and
// when little budget is left it returns fewer lanes (or zero → research-only)
// rather than overspending or stopping. It performs no I/O.

const int = (v, d) => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : d);

// Decide the effective lane count and per-lane provider for this tick.
//   targetLanes : desired concurrency (e.g. 10).
//   budgets     : [{provider, remaining}] free model-calls left today, per provider.
//   perLaneCalls: model calls one lane is expected to consume (attempts); >=1.
//   reserveRatio: fraction of each provider's remaining budget to hold back, so
//                 a tick never fully drains a provider (graceful degradation).
// Returns {lanes, assignments, throttled, reason}: assignments[i] is the
// provider for lane i; lanes === assignments.length <= targetLanes.
export function governLanes({targetLanes = 10, budgets = [], perLaneCalls = 2, reserveRatio = 0.1} = {}) {
  const target = Math.max(0, int(targetLanes, 0));
  const cost = Math.max(1, int(perLaneCalls, 1));
  const ratio = Number.isFinite(reserveRatio) && reserveRatio >= 0 && reserveRatio < 1 ? reserveRatio : 0.1;

  // Usable, fundable lanes per provider after the reserve.
  const pool = (Array.isArray(budgets) ? budgets : [])
    .map(b => ({provider: b?.provider, usable: Math.max(0, Math.floor(int(b?.remaining, 0) * (1 - ratio)))}))
    .filter(p => typeof p.provider === 'string' && p.provider && p.usable >= cost)
    .map(p => ({provider: p.provider, lanes: Math.floor(p.usable / cost)}));

  if (target === 0) return {lanes: 0, assignments: [], throttled: false, reason: 'target_zero'};
  const capacity = pool.reduce((s, p) => s + p.lanes, 0);
  if (capacity === 0) return {lanes: 0, assignments: [], throttled: true, reason: 'no_free_budget'};

  // Assign lanes greedily to the provider with the most fundable lanes left, so
  // load spreads and no provider is over-committed past its free budget.
  const assignments = [];
  const want = Math.min(target, capacity);
  const remaining = pool.map(p => ({...p}));
  while (assignments.length < want) {
    remaining.sort((a, b) => b.lanes - a.lanes || a.provider.localeCompare(b.provider));
    const pick = remaining[0];
    if (!pick || pick.lanes <= 0) break;
    assignments.push(pick.provider);
    pick.lanes -= 1;
  }
  return {
    lanes: assignments.length,
    assignments,
    throttled: assignments.length < target,
    reason: assignments.length < target ? 'budget_limited' : 'full_width',
  };
}

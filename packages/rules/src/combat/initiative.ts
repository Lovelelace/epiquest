/**
 * Initiative order of a combat: highest initiative first. Ties keep the order in which the
 * combatants joined; combatants without an initiative come last.
 */
export function initiativeOrder<Combatant extends { initiative: number | null }>(
  combatants: readonly Combatant[],
): Combatant[] {
  return combatants
    .map((combatant, index) => ({ combatant, index }))
    .sort(
      (a, b) => rank(b.combatant.initiative) - rank(a.combatant.initiative) || a.index - b.index,
    )
    .map(({ combatant }) => combatant);
}

function rank(initiative: number | null): number {
  return initiative ?? Number.MIN_SAFE_INTEGER;
}

import { ABILITIES } from "@epiquest/rules";
import type { DerivedStatisticsContract } from "@epiquest/schemas";
import { ABILITY_NAMES, formatModifier, mainStatistics, signed } from "@epiquest/character-guide";

/** Main statistics computed by the rules engine. */
export function StatisticsSummary({ statistics }: { statistics: DerivedStatisticsContract }) {
  const facts = mainStatistics(statistics);
  return (
    <div className="grid gap-4">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded border border-slate-300 p-2">
            <dt className="text-sm text-slate-700">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <table className="w-full text-left">
        <caption className="text-left font-semibold">Ability scores</caption>
        <thead>
          <tr>
            <th scope="col">Ability</th>
            <th scope="col">Score</th>
            <th scope="col">Modifier</th>
            <th scope="col">Saving throw</th>
          </tr>
        </thead>
        <tbody>
          {ABILITIES.map((ability) => (
            <tr key={ability} className="border-t border-slate-300">
              <th scope="row">{ABILITY_NAMES[ability]}</th>
              <td>{statistics.abilityScores[ability]}</td>
              <td>{formatModifier(statistics.abilityScores[ability])}</td>
              <td>
                {signed(statistics.savingThrows[ability].modifier)}
                {statistics.savingThrows[ability].proficiency !== "none" && " (proficient)"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

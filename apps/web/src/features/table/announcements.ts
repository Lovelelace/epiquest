import type { PlayerTableView } from "@epiquest/schemas";
import { describeArea } from "./areas";
import { describeCombat } from "./combat-labels";
import { describeHealth, describePosition } from "./labels";

/**
 * Sentences to announce to screen readers when the player view changes (A11Y-10).
 * Pure function: compares two successive views, knowing nothing about the network.
 */
export function describeChanges(previous: PlayerTableView | null, next: PlayerTableView): string[] {
  if (previous === null) {
    return [`Table "${next.map.name}" loaded: ${next.tokens.length} visible tokens.`];
  }
  return [
    ...describeTokenChanges(previous, next),
    ...describeNewRolls(previous, next),
    ...describeNewMessages(previous, next),
    ...describeAreaChanges(previous, next),
    ...describeJournal(previous, next),
    ...describeFog(previous, next),
    ...describeCombatChange(previous, next),
  ];
}

/** A new combat, a new turn or the end of the combat. */
function describeCombatChange(previous: PlayerTableView, next: PlayerTableView): string[] {
  const before = previous.combat;
  const after = next.combat;
  if (before !== null && after === null) return ["The combat is over."];
  if (after === null || after.round === 0) return [];
  if (before?.round === after.round && before.currentTokenId === after.currentTokenId) return [];
  return [describeCombat(after, next.tokens)];
}

function describeTokenChanges(previous: PlayerTableView, next: PlayerTableView): string[] {
  const before = new Map(previous.tokens.map((token) => [token.id, token]));
  const after = new Set(next.tokens.map((token) => token.id));
  const messages: string[] = [];

  for (const token of next.tokens) {
    const old = before.get(token.id);
    if (old === undefined) {
      messages.push(`${token.name} appears at ${describePosition(token.position)}.`);
      continue;
    }
    if (old.position.column !== token.position.column || old.position.row !== token.position.row) {
      messages.push(`${token.name} moves to ${describePosition(token.position)}.`);
    }
    if (describeHealth(old.health) !== describeHealth(token.health)) {
      messages.push(`${token.name}: ${describeHealth(token.health)}.`);
    }
    for (const condition of token.conditions) {
      if (!old.conditions.includes(condition)) messages.push(`${token.name} is ${condition}.`);
    }
    for (const condition of old.conditions) {
      if (!token.conditions.includes(condition)) {
        messages.push(`${token.name} is no longer ${condition}.`);
      }
    }
  }
  for (const token of previous.tokens) {
    if (!after.has(token.id)) messages.push(`${token.name} is no longer visible.`);
  }
  return messages;
}

function describeNewRolls(previous: PlayerTableView, next: PlayerTableView): string[] {
  const known = new Set(previous.rolls.map((roll) => roll.id));
  return next.rolls
    .filter((roll) => !known.has(roll.id))
    .map(
      (roll) => `${roll.author.name}: roll "${roll.label}" (${roll.expression}): ${roll.total}.`,
    );
}

function describeNewMessages(previous: PlayerTableView, next: PlayerTableView): string[] {
  const known = new Set(previous.chat.map((message) => message.id));
  return next.chat
    .filter((message) => !known.has(message.id))
    .map((message) => `${message.speaker ?? message.author.name} says: ${message.text}`);
}

function describeJournal(previous: PlayerTableView, next: PlayerTableView): string[] {
  const before = new Map(previous.handouts.map((handout) => [handout.id, handout]));
  return next.handouts.flatMap((handout) => {
    const old = before.get(handout.id);
    if (old === undefined) return [`New in the journal: ${handout.title}.`];
    if (old.title !== handout.title || old.body !== handout.body) {
      return [`Journal entry updated: ${handout.title}.`];
    }
    return [];
  });
}

function describeAreaChanges(previous: PlayerTableView, next: PlayerTableView): string[] {
  const before = new Set(previous.templates.map((area) => area.id));
  const after = new Set(next.templates.map((area) => area.id));
  return [
    ...next.templates
      .filter((area) => !before.has(area.id))
      .map((area) => `Area ${area.label}: ${describeArea(area)}.`),
    ...previous.templates
      .filter((area) => !after.has(area.id))
      .map((area) => `Area ${area.label} erased.`),
  ];
}

function describeFog(previous: PlayerTableView, next: PlayerTableView): string[] {
  const difference = next.revealedCells.length - previous.revealedCells.length;
  if (difference > 0) return [`${difference} cells revealed.`];
  if (difference < 0) return [`${-difference} cells covered by fog.`];
  return [];
}

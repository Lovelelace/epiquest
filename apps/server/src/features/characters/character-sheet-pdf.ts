import { ABILITIES, ABILITY_LABELS, SKILL_LABELS, SKILLS } from "@epiquest/rules";
import type { Character } from "@epiquest/schemas";
import PDFDocument from "pdfkit";

const MARGIN = 50;
const BODY_SIZE = 10;
const HEADING_SIZES = { 1: 20, 2: 14 } as const;
const COIN_LABELS = { cp: "cp", sp: "sp", ep: "ep", gp: "gp", pp: "pp" } as const;
const ENCUMBRANCE_LABELS = {
  none: "not encumbered",
  encumbered: "encumbered",
  "heavily-encumbered": "heavily encumbered",
  overloaded: "overloaded",
} as const;
const PROFICIENCY_LABELS = { none: "", proficient: " (proficient)", expertise: " (expertise)" };

/** Attribution required by the SRD 5.1 license. */
export const SRD_ATTRIBUTION =
  "Game content from the System Reference Document 5.1, licensed under the Creative Commons " +
  "Attribution 4.0 International (CC BY 4.0).";

function signed(value: number): string {
  return value >= 0 ? `+${value}` : `-${Math.abs(value)}`;
}

export interface PdfOptions {
  /** Disables stream compression (tests: structure readable in the file). */
  compress?: boolean;
}

/**
 * Character sheet as a Tagged PDF: selectable text, H1/H2 headings, paragraphs and lists in
 * reading order, declared document language and title.
 * No branding or logo: only the character's data and the SRD attribution.
 */
export function renderCharacterSheetPdf(
  character: Character,
  options: PdfOptions = {},
): Promise<Buffer> {
  const title = `Character sheet: ${character.name}`;
  const doc = new PDFDocument({
    size: "A4",
    margin: MARGIN,
    pdfVersion: "1.7",
    tagged: true,
    lang: "en-US",
    displayTitle: true,
    compress: options.compress ?? true,
    info: { Title: title, Subject: "Character sheet" },
  });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const root = doc.struct("Document");
  doc.addStructure(root);
  const heading = (level: 1 | 2, text: string) => {
    if (level === 2) doc.moveDown(0.6);
    doc
      .font("Helvetica-Bold")
      .fontSize(HEADING_SIZES[level])
      .text(text, { structParent: root, structType: `H${level}` });
  };
  const paragraph = (text: string) => {
    doc.font("Helvetica").fontSize(BODY_SIZE).text(text, { structParent: root, structType: "P" });
  };
  const list = (items: string[]) => {
    if (items.length === 0) return paragraph("None.");
    doc.font("Helvetica").fontSize(BODY_SIZE).list(items, { structParent: root });
  };

  const { statistics, state } = character;
  heading(1, character.name);
  paragraph(
    [
      `${character.species.name}, level ${character.level} ${character.class.name}`,
      character.subclass ? `(${character.subclass.name})` : "",
      `- background: ${character.background.name}.`,
    ]
      .filter(Boolean)
      .join(" "),
  );

  heading(2, "Combat");
  list([
    `Armor Class: ${statistics.armorClass}${statistics.hasStealthDisadvantage ? " (disadvantage on Stealth)" : ""}`,
    `Hit points: ${state.currentHitPoints} of ${statistics.hitPointMaximum}, ${state.temporaryHitPoints} temporary`,
    `Hit dice: ${state.hitDiceRemaining} of ${statistics.hitDice.count} (d${statistics.hitDice.die})`,
    `Initiative: ${signed(statistics.initiative)}`,
    `Speed: ${statistics.speed} feet`,
    `Proficiency bonus: ${signed(statistics.proficiencyBonus)}`,
    `Passive Perception: ${statistics.passivePerception}`,
  ]);

  heading(2, "Ability scores");
  list(
    ABILITIES.map(
      (ability) =>
        `${ABILITY_LABELS[ability]}: ${statistics.abilityScores[ability]} (${signed(statistics.abilityModifiers[ability])})`,
    ),
  );

  heading(2, "Saving throws");
  list(
    ABILITIES.map((ability) => {
      const save = statistics.savingThrows[ability];
      return `${ABILITY_LABELS[ability]}: ${signed(save.modifier)}${PROFICIENCY_LABELS[save.proficiency]}`;
    }),
  );

  heading(2, "Skills");
  list(
    [...SKILLS]
      .sort((left, right) => SKILL_LABELS[left].localeCompare(SKILL_LABELS[right], "en"))
      .flatMap((skill) => {
        const check = statistics.skills[skill];
        return check
          ? [
              `${SKILL_LABELS[skill]}: ${signed(check.modifier)}${PROFICIENCY_LABELS[check.proficiency]}`,
            ]
          : [];
      }),
  );

  heading(2, "Attacks");
  list(
    character.attacks.map(
      (attack) =>
        `${attack.name}: ${signed(attack.attackBonus)} to hit, ${attack.damage} ${attack.damageType}`,
    ),
  );

  if (statistics.spellcasting) {
    const spellcasting = statistics.spellcasting;
    heading(2, "Spells");
    paragraph(
      `Spellcasting ability: ${ABILITY_LABELS[spellcasting.ability]}, spell save DC ${spellcasting.saveDc}, spell attack ${signed(spellcasting.attackBonus)}.`,
    );
    const slots = spellcasting.slots.slots.map(
      (count, index) =>
        `level ${index + 1}: ${count - (state.spellSlotsUsed[index] ?? 0)} of ${count}`,
    );
    if (spellcasting.slots.pact) {
      const pact = spellcasting.slots.pact;
      slots.push(
        `pact magic (level ${pact.slotLevel}): ${pact.count - state.pactSlotsUsed} of ${pact.count}`,
      );
    }
    paragraph(`Remaining spell slots: ${slots.length > 0 ? slots.join("; ") : "none"}.`);
    paragraph("Cantrips:");
    list(character.cantrips.map((spell) => spell.name));
    paragraph("Known or prepared spells:");
    list(character.spells.map((spell) => `${spell.name} (level ${spell.level})`));
  }

  heading(2, "Features");
  list(character.features.map((feature) => `${feature.name} (level ${feature.level})`));

  heading(2, "Inventory");
  list(
    state.inventory.map(
      (item) =>
        `${item.quantity} x ${item.name}, ${item.weight * item.quantity} lb${item.isEquipped ? ", equipped" : ""}`,
    ),
  );
  paragraph(
    `Carried weight: ${statistics.carrying.weight} lb of ${statistics.carrying.capacity} lb (${ENCUMBRANCE_LABELS[statistics.carrying.encumbrance]}).`,
  );
  paragraph(
    `Money: ${Object.entries(COIN_LABELS)
      .map(([coin, label]) => `${state.money[coin as keyof typeof COIN_LABELS]} ${label}`) // keys of COIN_LABELS
      .join(", ")}.`,
  );

  if (state.notes.trim()) {
    heading(2, "Notes");
    paragraph(state.notes);
  }

  doc.moveDown(1);
  paragraph(SRD_ATTRIBUTION);
  root.end();
  doc.end();
  return finished;
}

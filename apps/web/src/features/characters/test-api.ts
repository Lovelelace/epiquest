import { EMPTY_DRAFT_CHOICES, type CharacterDraft } from "@epiquest/schemas";
import { vi } from "vitest";
import { TEST_CHARACTER } from "./test-character";

const OWNER_ID = "44444444-4444-4444-8444-444444444444";

/** Fake server for the wizard tests: in-memory draft and a few SRD entries. */
export function mockApi(
  initial: Partial<CharacterDraft> = {},
  { signedIn = true }: { signedIn?: boolean } = {},
) {
  let draft: CharacterDraft = {
    id: "11111111-1111-4111-8111-111111111111",
    step: "species",
    choices: { ...EMPTY_DRAFT_CHOICES },
    abilityRolls: null,
    updatedAt: "2026-11-23T10:00:00.000Z",
    ...initial,
  };
  const summary = (slug: string, name: string) => ({
    id: "22222222-2222-4222-8222-222222222222",
    slug,
    name,
  });
  const lists: Record<string, unknown[]> = {
    species: [
      { ...summary("elf", "Elf"), size: "medium", speed: 30 },
      { ...summary("high-elf", "High Elf"), size: null, speed: null },
      { ...summary("human", "Human"), size: "medium", speed: 30 },
    ],
    classes: [
      { ...summary("fighter", "Fighter"), hitDie: 10 },
      { ...summary("wizard", "Wizard"), hitDie: 6 },
    ],
    backgrounds: [summary("acolyte", "Acolyte")],
  };
  const details: Record<string, Record<string, unknown>> = {
    elf: { speed: 30, subraces: [{ index: "high-elf", name: "High Elf" }], ability_bonuses: [] },
    "high-elf": { race: { index: "elf" } },
    human: { speed: 30 },
    fighter: { hit_die: 10 },
    wizard: { hit_die: 6, saving_throws: [{ name: "INT" }, { name: "WIS" }] },
    acolyte: { starting_proficiencies: [{ name: "Skill: Insight" }] },
  };
  const options = {
    skillChoice: { count: 2, options: ["arcana", "history", "insight", "investigation"] },
    grantedSkills: ["perception", "insight", "religion"],
    expertiseCount: 0,
    originBonuses: [
      { ability: "dex", amount: 2, source: "species" },
      { ability: "int", amount: 1, source: "species" },
    ],
    subclass: { level: 2, options: [{ slug: "evocation", name: "Evocation" }] },
    spellcasting: {
      ability: "int",
      cantripsKnown: 2,
      maxSpells: 2,
      maxSpellLevel: 1,
      spellList: [
        { slug: "fire-bolt", name: "Fire Bolt", level: 0 },
        { slug: "light", name: "Light", level: 0 },
        { slug: "mage-hand", name: "Mage Hand", level: 0 },
        { slug: "magic-missile", name: "Magic Missile", level: 1 },
        { slug: "shield", name: "Shield", level: 1 },
        { slug: "sleep", name: "Sleep", level: 1 },
      ],
    },
    fixedEquipment: [{ slug: "spellbook", name: "Spellbook", quantity: 1 }],
    equipmentChoices: [
      {
        description: "(a) a quarterstaff or (b) a dagger",
        options: [
          {
            label: "1 × Quarterstaff",
            items: [{ slug: "quarterstaff", name: "Quarterstaff", quantity: 1 }],
          },
          { label: "1 × Dagger", items: [{ slug: "dagger", name: "Dagger", quantity: 1 }] },
        ],
      },
    ],
  };
  const json = (body: unknown, status = 200) =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );

  // Off by default: most tests only check what the wizard sends.
  let clearsDependents = false;
  const rollRequests: object[] = [];
  const actions: object[] = [];
  const levelUps: object[] = [];
  const levelUpOptions = {
    nextLevel: 2,
    hitDie: 6,
    averageHitPoints: 4,
    features: [{ slug: "arcane-tradition", name: "Arcane Tradition" }],
    subclassOptions: [{ slug: "evocation", name: "Evocation" }],
    abilityScoreImprovement: false,
    expertiseCount: 0,
    newCantrips: 0,
    maxSpells: 5,
    spellList: options.spellcasting.spellList,
  };
  const fetchMock = vi.fn((input: string, init?: RequestInit) => {
    const url = new URL(input);
    const [, first, second, third] = url.pathname.split("/");
    if (first === "auth" && second === "me")
      return signedIn
        ? json({ id: OWNER_ID, email: "lea@epiquest.fr", displayName: "Léa" })
        : json({ code: "UNAUTHENTICATED", message: "You are not signed in." }, 401);
    if (first === "characters" && !signedIn)
      return json({ code: "UNAUTHENTICATED", message: "You are not signed in." }, 401);
    if (first === "characters" && !second) {
      const { id, name, level, species, class: characterClass } = TEST_CHARACTER;
      return json([{ id, name, level, species, class: characterClass }]);
    }
    if (first === "characters" && third === "rolls" && init?.method === "POST") {
      const request = JSON.parse(String(init.body)) as {
        kind: string;
        key?: string;
        visibility: string;
        mode?: string;
      };
      const isHidden = request.visibility === "hidden";
      const advantage = request.mode === "advantage";
      const roll = {
        id: crypto.randomUUID(),
        label: request.kind === "skill" && request.key === "arcana" ? "Arcana" : "Initiative",
        expression: advantage ? "2d20kh1 + 5" : "1d20 + 5",
        groups: isHidden
          ? []
          : [
              {
                count: advantage ? 2 : 1,
                sides: 20,
                rolls: advantage ? [4, 11] : [11],
                rerolledFrom: advantage ? [null, null] : [null],
                kept: advantage ? [false, true] : [true],
                subtotal: 11,
                span: { start: 0, end: advantage ? 7 : 4 },
              },
            ],
        detail: isHidden ? null : advantage ? "2d20kh1 [(4), 11] + 5 = 16" : "1d20 [11] + 5 = 16",
        total: isHidden ? null : 16,
        visibility: request.visibility,
        rolledAt: "2026-11-23T10:00:00.000Z",
      };
      rollRequests.push(request);
      return json(roll, 201);
    }
    if (first === "characters" && third === "rolls") return json([]);
    if (first === "characters" && third === "history") return json([]);
    if (first === "characters" && third === "level-up" && init?.method === "POST") {
      const request = JSON.parse(String(init.body)) as { subclass?: string };
      levelUps.push(request);
      if (!request.subclass)
        return json(
          {
            code: "LEVEL_UP_INVALID",
            message: "The new level's choices do not follow the rules.",
            details: [{ code: "SUBCLASS_REQUIRED", message: "Choose a subclass." }],
          },
          422,
        );
      return json({ ...TEST_CHARACTER, level: 2 });
    }
    if (first === "characters" && third === "level-up") return json(levelUpOptions);
    if (first === "characters" && third === "actions") {
      const action = JSON.parse(String(init?.body)) as { type: string; amount?: number };
      actions.push(action);
      if (action.type === "money")
        return json(
          { code: "INSUFFICIENT_FUNDS", message: "The purse does not hold enough money." },
          422,
        );
      const current =
        TEST_CHARACTER.state.currentHitPoints -
        (action.type === "damage" ? (action.amount ?? 0) : 0);
      return json({
        ...TEST_CHARACTER,
        state: { ...TEST_CHARACTER.state, currentHitPoints: current },
      });
    }
    if (first === "characters") return json(TEST_CHARACTER);
    if (first === "character-drafts" && third === "options") return json(options);
    if (first === "character-drafts" && third === "preview") {
      const violations = draft.choices.name
        ? []
        : [{ code: "NAME_REQUIRED", message: "Give your character a name.", path: "name" }];
      return json({ violations, statistics: null });
    }
    if (first === "character-drafts" && third === "character") {
      return draft.choices.name
        ? json(TEST_CHARACTER, 201)
        : json(
            { code: "CHARACTER_INVALID", message: "The character does not follow the rules." },
            422,
          );
    }
    if (first === "character-drafts" && third === "ability-rolls") {
      const abilityRolls = [15, 14, 13, 12, 10, 8].map((total) => ({
        dice: [1, total - 12 > 0 ? 6 : 5, 4, 3],
        total,
      }));
      draft = {
        ...draft,
        abilityRolls,
        choices: { ...draft.choices, abilityMethod: "rolled", baseAbilityScores: null },
      };
      return json(draft, 201);
    }
    if (first === "character-drafts") {
      if (init?.method === "PATCH") {
        const update = JSON.parse(String(init.body)) as {
          step?: CharacterDraft["step"];
          choices?: Partial<CharacterDraft["choices"]>;
        };
        const classChanged =
          update.choices?.class !== undefined && update.choices.class !== draft.choices.class;
        const cleared =
          clearsDependents && classChanged
            ? {
                chosenSkills: [],
                expertise: [],
                subclass: null,
                cantrips: [],
                spells: [],
                equipment: [],
              }
            : {};
        draft = {
          ...draft,
          step: update.step ?? draft.step,
          choices: { ...draft.choices, ...update.choices, ...cleared },
        };
      }
      return json(draft);
    }
    if (first === "srd" && second && !third) {
      const items = lists[second] ?? [];
      return json({ items, page: 1, pageSize: 100, total: items.length });
    }
    if (first === "srd" && second && third) {
      const item = (lists[second] ?? []).find(
        (entry) => (entry as { slug: string }).slug === third,
      );
      return json({ ...(item as object), description: "Rules text.", data: details[third] ?? {} });
    }
    return json({ code: "NOT_FOUND", message: "Not found" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    fetchMock,
    current: () => draft,
    rollRequests,
    actions,
    levelUps,
    /** Clears the choices that depend on the class when it changes, like the real server. */
    clearOnClassChange: () => {
      clearsDependents = true;
    },
  };
}

import {
  type CharacterDraft,
  type CharacterDraftUpdate,
  type CreationOptions,
  EMPTY_DRAFT_CHOICES,
} from "@epiquest/schemas";

export const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
export const CHARACTER_ID = "33333333-3333-4333-8333-333333333333";

/** What a high elf wizard may choose, shortened. */
const OPTIONS: CreationOptions = {
  skillChoice: { count: 2, options: ["arcana", "history", "insight", "investigation"] },
  grantedSkills: ["perception", "insight"],
  expertiseCount: 0,
  originBonuses: [{ ability: "dex", amount: 2, source: "species" }],
  subclass: { level: 2, options: [] },
  spellcasting: {
    ability: "int",
    cantripsKnown: 1,
    maxSpells: 1,
    maxSpellLevel: 1,
    spellList: [
      { slug: "light", name: "Light", level: 0 },
      { slug: "mage-hand", name: "Mage Hand", level: 0 },
      { slug: "shield", name: "Shield", level: 1 },
      { slug: "sleep", name: "Sleep", level: 1 },
    ],
  },
  fixedEquipment: [{ slug: "spellbook", name: "Spellbook", quantity: 1 }],
  equipmentChoices: [
    {
      description: "(a) a quarterstaff or (b) a dagger",
      options: [
        { label: "1 × Quarterstaff", items: [] },
        { label: "1 × Dagger", items: [] },
      ],
    },
  ],
};

const summary = (slug: string, name: string) => ({
  id: "22222222-2222-4222-8222-222222222222",
  slug,
  name,
});
const LISTS: Record<string, unknown[]> = {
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
const DETAILS: Record<string, Record<string, unknown>> = {
  elf: { speed: 30, subraces: [{ index: "high-elf", name: "High Elf" }] },
  "high-elf": { race: { index: "elf" } },
};

export const NORA = {
  id: "88888888-8888-4888-8888-888888888888",
  email: "nora@example.com",
  displayName: "Nora",
};

/** Stands in for the server: keeps the draft, and what was asked of it. */
export function fakeServer(initial: Partial<CharacterDraft> = {}, character: object = {}) {
  let draft: CharacterDraft = {
    id: DRAFT_ID,
    step: "species",
    choices: { ...EMPTY_DRAFT_CHOICES },
    abilityRolls: null,
    updatedAt: "2026-12-22T10:00:00.000Z",
    ...initial,
  };
  const updates: CharacterDraftUpdate[] = [];
  const server = {
    updates,
    isDown: false,
    /** The account of the phone's session, and its characters. */
    account: NORA as typeof NORA | null,
    characters: [] as unknown[],
    /** Whether the draft can be read by who asks. */
    hasDraft: true,
    draft: () => draft,
  };
  const refuse = (status: number, code: string) =>
    Response.json({ code, message: `Refused: ${code}` }, { status });

  const answer = (url: string, init?: RequestInit): Response => {
    const path = url.replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "");
    const [, root, id, action] = path.split("/");
    if (root === "srd" && id) {
      const items = LISTS[id] ?? [];
      if (!action) return Response.json({ items, page: 1, pageSize: 100, total: items.length });
      const entry = items.find((item) => (item as { slug: string }).slug === action) as object;
      return Response.json({ ...entry, description: "", data: DETAILS[action] ?? {} });
    }
    if (root === "auth")
      return server.account ? Response.json(server.account) : refuse(401, "UNAUTHENTICATED");
    if (root === "characters") return Response.json(id ? character : server.characters);
    if (!server.hasDraft) return refuse(404, "DRAFT_NOT_FOUND");
    if (action === "options") return Response.json(OPTIONS);
    if (action === "preview") return Response.json({ violations: [], statistics: null });
    if (action === "character") return Response.json(character, { status: 201 });
    if (init?.method === "PATCH") {
      const update = JSON.parse(String(init.body)) as CharacterDraftUpdate;
      updates.push(update);
      draft = {
        ...draft,
        step: update.step ?? draft.step,
        choices: { ...draft.choices, ...update.choices } as CharacterDraft["choices"],
        updatedAt: new Date(Date.parse(draft.updatedAt) + 1000).toISOString(),
      };
    }
    return Response.json(draft);
  };

  jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    // Like a real one, the answer comes later: several taps can happen meanwhile.
    await new Promise((resolve) => setTimeout(resolve, 5));
    if (server.isDown) throw new TypeError("offline");
    return answer(String(url), init);
  });
  return server;
}

import {
  type Character,
  type CharacterAction,
  characterHistoryEntrySchema,
  type CharacterHistoryEntry,
  type CharacterRoll,
  characterRollSchema,
  type CharacterRollRequest,
  levelUpOptionsSchema,
  type LevelUpOptions,
  type LevelUpRequest,
  characterDraftSchema,
  type CharacterDraft,
  type CharacterDraftUpdate,
  type CreationOptions,
  characterSchema,
  creationOptionsSchema,
  type CreationPreview,
  creationPreviewSchema,
  type CharacterSummary,
  characterSummarySchema,
  srdDetailExtension,
  srdPageSchema,
  srdSummarySchemas,
} from "@epiquest/schemas";
import { apiRequest } from "../../shared/api";

/** Starts a draft: every choice is saved on the server, as on the website. */
export function createDraft(): Promise<CharacterDraft> {
  return apiRequest(characterDraftSchema, "/character-drafts", { method: "POST" });
}

export function getDraft(id: string): Promise<CharacterDraft> {
  return apiRequest(characterDraftSchema, `/character-drafts/${id}`);
}

export function updateDraft(id: string, update: CharacterDraftUpdate): Promise<CharacterDraft> {
  return apiRequest(characterDraftSchema, `/character-drafts/${id}`, {
    method: "PATCH",
    body: update,
  });
}

/** Has the server roll 4d6 six times; only once per draft. */
export function rollAbilities(id: string): Promise<CharacterDraft> {
  return apiRequest(characterDraftSchema, `/character-drafts/${id}/ability-rolls`, {
    method: "POST",
  });
}

/** What the species, class and background allow for the next steps. */
export function getCreationOptions(id: string): Promise<CreationOptions> {
  return apiRequest(creationOptionsSchema, `/character-drafts/${id}/options`);
}

export type OriginEntity = "species" | "classes" | "backgrounds";

export interface SrdOption {
  slug: string;
  name: string;
}

export interface SrdOptionDetail extends SrdOption {
  description: string;
  data: Record<string, unknown>;
}

/** Options of an origin. Subspecies are left out: they are offered with their species. */
export async function listOptions(entity: OriginEntity): Promise<SrdOption[]> {
  const page = await apiRequest(
    srdPageSchema(srdSummarySchemas[entity]),
    `/srd/${entity}?pageSize=100`,
  );
  // Only a species has a speed: a subspecies takes it from its species.
  return entity === "species"
    ? page.items.filter((item) => "speed" in item && item.speed !== null)
    : page.items;
}

export function getOption(entity: OriginEntity, slug: string): Promise<SrdOptionDetail> {
  return apiRequest(srdSummarySchemas[entity].extend(srdDetailExtension), `/srd/${entity}/${slug}`);
}

/** The signed-in account's characters, the last changed first. */
export function listMyCharacters(): Promise<CharacterSummary[]> {
  return apiRequest(characterSummarySchema.array(), "/characters");
}

export function getCharacter(id: string): Promise<Character> {
  return apiRequest(characterSchema, `/characters/${id}`);
}

/** Remaining errors and statistics, before the character is created. */
export function getCreationPreview(draftId: string): Promise<CreationPreview> {
  return apiRequest(creationPreviewSchema, `/character-drafts/${draftId}/preview`);
}

/** Creates the character from the draft; refused (422) if a rule is not met. */
export function createCharacter(draftId: string): Promise<Character> {
  return apiRequest(characterSchema, `/character-drafts/${draftId}/character`, { method: "POST" });
}

export function rollFromSheet(
  characterId: string,
  request: CharacterRollRequest,
): Promise<CharacterRoll> {
  return apiRequest(characterRollSchema, `/characters/${characterId}/rolls`, {
    method: "POST",
    body: request,
  });
}

export function getRecentRolls(characterId: string): Promise<CharacterRoll[]> {
  return apiRequest(characterRollSchema.array(), `/characters/${characterId}/rolls`);
}

export function actOnCharacter(characterId: string, action: CharacterAction): Promise<Character> {
  return apiRequest(characterSchema, `/characters/${characterId}/actions`, {
    method: "POST",
    body: action,
  });
}

export function getHistory(characterId: string): Promise<CharacterHistoryEntry[]> {
  return apiRequest(characterHistoryEntrySchema.array(), `/characters/${characterId}/history`);
}

/** Searches SRD equipment by (English) name. */
export async function searchItems(query: string): Promise<SrdOption[]> {
  const params = new URLSearchParams({ q: query, kind: "equipment", pageSize: "10" });
  const page = await apiRequest(
    srdPageSchema(srdSummarySchemas.items),
    `/srd/items?${params.toString()}`,
  );
  return page.items;
}

export function getLevelUpOptions(characterId: string): Promise<LevelUpOptions> {
  return apiRequest(levelUpOptionsSchema, `/characters/${characterId}/level-up`);
}

/** Advances to the next level: the server validates the choices and rolls the hit die if needed. */
export function levelUp(characterId: string, request: LevelUpRequest): Promise<Character> {
  return apiRequest(characterSchema, `/characters/${characterId}/level-up`, {
    method: "POST",
    body: request,
  });
}

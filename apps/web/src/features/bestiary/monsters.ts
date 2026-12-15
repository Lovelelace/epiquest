import { abilityModifier } from "@epiquest/rules";

export const MONSTER_TYPES = [
  "aberration",
  "beast",
  "celestial",
  "construct",
  "dragon",
  "elemental",
  "fey",
  "fiend",
  "giant",
  "humanoid",
  "monstrosity",
  "ooze",
  "plant",
  "swarm of Tiny beasts",
  "undead",
] as const;

export const MONSTER_SIZES = ["tiny", "small", "medium", "large", "huge", "gargantuan"] as const;

/** Challenge ratings found in the SRD, for the filters. */
export const CHALLENGE_RATINGS = [
  0, 0.125, 0.25, 0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 22,
  23, 24, 30,
] as const;

/** Challenge rating as written in the rules: 1/8, 1/4, 1/2, then whole numbers. */
export function formatChallenge(rating: number): string {
  if (rating === 0.125) return "1/8";
  if (rating === 0.25) return "1/4";
  if (rating === 0.5) return "1/2";
  return String(rating);
}

export function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function signedModifier(score: number): string {
  const modifier = abilityModifier(Math.min(30, Math.max(1, score)));
  return modifier >= 0 ? `+${modifier}` : `−${Math.abs(modifier)}`;
}

export interface BestiaryQuery {
  q: string;
  type: string;
  size: string;
  minChallengeRating: string;
  maxChallengeRating: string;
  page: number;
}

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function challenge(value: string): string {
  return (CHALLENGE_RATINGS as readonly number[]).includes(Number(value)) && value !== ""
    ? value
    : "";
}

export function parseBestiaryQuery(params: RawParams): BestiaryQuery {
  const type = first(params.type);
  const size = first(params.size);
  const page = Number(first(params.page));
  return {
    q: first(params.q).slice(0, 100),
    type: (MONSTER_TYPES as readonly string[]).includes(type) ? type : "",
    size: (MONSTER_SIZES as readonly string[]).includes(size) ? size : "",
    minChallengeRating: challenge(first(params.minChallengeRating)),
    maxChallengeRating: challenge(first(params.maxChallengeRating)),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function bestiaryApiParams(query: BestiaryQuery): Record<string, string | number> {
  const params: Record<string, string | number> = { pageSize: 20, page: query.page };
  for (const key of ["q", "type", "size", "minChallengeRating", "maxChallengeRating"] as const) {
    if (query[key]) params[key] = query[key];
  }
  return params;
}

export function bestiaryUrl(query: BestiaryQuery, changes: Partial<BestiaryQuery> = {}): string {
  const next = { ...query, ...changes };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) {
    if (value === "" || (key === "page" && value === 1)) continue;
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `/bestiary?${search}` : "/bestiary";
}

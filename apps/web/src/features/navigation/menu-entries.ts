/** Une entrée du menu principal. Les features pas encore faites ont une page « bientôt disponible ». */
export interface MenuEntry {
  label: string;
  href: string;
  /** Phrase courte qui dit à quoi sert la section (accueil, page « bientôt disponible »). */
  summary: string;
  isAvailable: boolean;
  /** Issue qui suit la feature, pour celles qui ne sont pas encore faites. */
  issue?: number;
}

/** Sections du produit, dans l'ordre du menu. Seule source de vérité pour le menu et l'accueil. */
export const MENU_ENTRIES: readonly MenuEntry[] = [
  {
    label: "Parties",
    href: "/parties",
    summary: "Retrouver ses campagnes et ouvrir la table, côté MJ ou côté joueurs.",
    isAvailable: true,
  },
  {
    label: "Personnages",
    href: "/personnages",
    summary: "Créer un personnage pas à pas et consulter sa fiche.",
    isAvailable: true,
  },
  {
    label: "Dés",
    href: "/des",
    summary: "Lancer des dés en notation 5e, avec l'historique et les probabilités.",
    isAvailable: true,
  },
  {
    label: "Bestiaire",
    href: "/bestiaire",
    summary: "Chercher un monstre du SRD par nom, type ou facteur de puissance et lire sa fiche.",
    isAvailable: false,
    issue: 101,
  },
  {
    label: "Rencontres",
    href: "/rencontres",
    summary: "Composer une rencontre et connaître sa difficulté pour le groupe.",
    isAvailable: false,
    issue: 102,
  },
  {
    label: "Cartes",
    href: "/cartes",
    summary: "Dessiner une carte avec murs, portes et image de fond, et gérer le brouillard.",
    isAvailable: false,
    issue: 89,
  },
  {
    label: "Combat",
    href: "/combat",
    summary:
      "Suivre l'initiative, résoudre les attaques et appliquer les effets, le MJ gardant la main.",
    isAvailable: false,
    issue: 104,
  },
  {
    label: "Règles",
    href: "/regles",
    summary: "Consulter les sorts, objets et règles du SRD 5.1.",
    isAvailable: false,
    issue: 11,
  },
];

/** Liens vers le compte, affichés à part dans le menu. */
export const ACCOUNT_ENTRIES: readonly MenuEntry[] = [
  {
    label: "Se connecter",
    href: "/connexion",
    summary: "Se connecter pour retrouver ses parties et ses personnages.",
    isAvailable: false,
    issue: 94,
  },
  {
    label: "Créer un compte",
    href: "/inscription",
    summary: "Créer un compte pour lancer des parties et inviter ses joueurs.",
    isAvailable: false,
    issue: 94,
  },
];

const ISSUES_URL = "https://github.com/Lovelelace/epiquest/issues";

/** Adresse de l'issue qui suit une feature. */
export function issueUrl(issue: number): string {
  return `${ISSUES_URL}/${issue}`;
}

/** Vrai si `pathname` est la page de l'entrée ou une de ses sous-pages. */
export function isCurrentSection(entryHref: string, pathname: string): boolean {
  return pathname === entryHref || pathname.startsWith(`${entryHref}/`);
}

/** Retrouve une entrée par son adresse, pour les pages « bientôt disponible ». */
export function menuEntry(href: string): MenuEntry {
  const entry = [...MENU_ENTRIES, ...ACCOUNT_ENTRIES].find((candidate) => candidate.href === href);
  if (!entry) throw new Error(`Aucune entrée de menu pour ${href}`);
  return entry;
}

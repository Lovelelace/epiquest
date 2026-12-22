import type { WizardStep } from "@epiquest/schemas";

/** Why each step matters, and tips for players new to the game. */
export const STEP_GUIDES: Record<WizardStep, { why: string; tips: string[] }> = {
  species: {
    why: "Your species gives ability score bonuses, a speed and traits such as darkvision. It matters less than the class: any species can play any class.",
    tips: [
      "A bonus to your class's main ability makes the first levels easier, but it is never required.",
      "Some species have subspecies (for example Elf, then High Elf): choose one to continue.",
      "New to the game? Start from a ready-made character above, then change what you like.",
    ],
  },
  class: {
    why: "The class is your biggest choice: it decides what you do in a fight and outside it, your hit points and your spells.",
    tips: [
      "Fighter, barbarian, rogue and paladin are the simplest to start with.",
      "Cleric, druid and wizard cast many spells: more to read, more options at the table.",
      "Changing the class later clears the skills, spells and equipment, which depend on it.",
    ],
  },
  background: {
    why: "Your background tells what your character did before adventuring. It gives two skills, a few items and ideas for role-play.",
    tips: ["The SRD has one background, the acolyte: it adds Insight and Religion."],
  },
  abilities: {
    why: "The six scores say what your character is good at. Every roll uses one of them: put the highest where your class needs it.",
    tips: [
      "The standard array is the quickest method and is always balanced.",
      "Constitution adds hit points: it helps every class survive.",
      "A modifier goes up by 1 every 2 points: 14 and 15 both give +2.",
    ],
  },
  skills: {
    why: "Skills are what your character is trained in: you add your proficiency bonus (+2 at level 1) to those checks.",
    tips: [
      "Perception is the most rolled skill in most games.",
      "Pick skills that use your best abilities: they get the highest bonus.",
    ],
  },
  equipment: {
    why: "Your starting equipment gives your attacks and your Armor Class. Each choice offers one of several options.",
    tips: [
      "Heavy weapons and armor need Strength; finesse and ranged weapons use Dexterity.",
      "Not sure? The suggested options match the scores your class relies on.",
    ],
  },
  spells: {
    why: "Cantrips can be cast as often as you like. 1st-level spells use spell slots, which come back after a long rest.",
    tips: [
      "Take at least one cantrip that deals damage: it is your basic attack.",
      "A spell that protects or heals the group is always welcome.",
    ],
  },
  summary: {
    why: "Check every choice before creating the character. Afterwards, changes go through the character sheet and leveling up.",
    tips: [
      "Every line of the list has a Change button that reopens its step.",
      "The statistics below are computed by the rules engine from your choices.",
    ],
  },
};

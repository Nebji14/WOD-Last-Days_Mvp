/**
 * Aperçu de la réserve avant le jet, calculé comme le fait le serveur.
 *
 * Le serveur recompose la réserve lui-même : cet aperçu sert seulement à
 * montrer au joueur ce qu'il va lancer.
 */
import {
  ATTRIBUTES,
  type AttributeName,
  type Character,
  type Entry,
  type Sheet,
  SKILLS,
  type SkillName,
} from "@/features/characters/model";
import { woundPenalty } from "@/features/sheet/health";

import type { RollPart } from "./model";

const WILLPOWER_BONUS = 3;

export type NpcTrait = "power" | "finesse" | "resilience";

/** Ce que le joueur a choisi sur la fiche. */
export interface RollChoice {
  readonly attribute: AttributeName | null;
  /** Compétence ou second attribut. */
  readonly second: AttributeName | SkillName | null;
  /** Puissance, Finesse ou Résilience d'un PNJ simplifié, additionnées. */
  readonly traits: readonly NpcTrait[];
  readonly specialty: boolean;
  readonly willpower: boolean;
  /** L'Avantage surnaturel s'ajoute à la réserve. */
  readonly supernatural: boolean;
  /** Malus annoncé par le MJ, en dés retirés. */
  readonly malus: number;
  /** Bonus annoncé par le MJ, en dés ajoutés. */
  readonly bonus: number;
  readonly again: 8 | 9 | 10;
  readonly rote: boolean;
  readonly secret: boolean;
  /** Jet secret entendu par la table. */
  readonly audible: boolean;
}

export const EMPTY_CHOICE: RollChoice = {
  attribute: null,
  second: null,
  traits: [],
  specialty: false,
  willpower: false,
  supernatural: false,
  malus: 0,
  bonus: 0,
  again: 10,
  rote: false,
  secret: false,
  audible: false,
};

const ATTRIBUTE_LIST: readonly string[] = Object.values(ATTRIBUTES).flat();

export function isAttribute(name: string): name is AttributeName {
  return ATTRIBUTE_LIST.includes(name);
}

/** Malus d'une compétence à 0 : −3 mentale, −1 physique ou sociale. */
export function unskilledPenalty(skill: SkillName): number {
  return (SKILLS.mental as readonly string[]).includes(skill) ? -3 : -1;
}

/** Volonté, blessures, malus et bonus du MJ, comme le serveur les ajoute. */
export function bonusParts(choice: RollChoice, penalty: number): RollPart[] {
  const parts: RollPart[] = [];
  if (choice.willpower) {
    parts.push({ key: "willpower", value: WILLPOWER_BONUS });
  }
  if (penalty !== 0) {
    parts.push({ key: "wounds", value: penalty });
  }
  if (choice.malus !== 0) {
    parts.push({ key: "modifier", value: -choice.malus });
  }
  if (choice.bonus !== 0) {
    parts.push({ key: "gm_bonus", value: choice.bonus });
  }
  return parts;
}

/** Composition du jet choisi ; vide tant que rien n'est sélectionné. */
export function previewParts(character: Character, sheet: Sheet, choice: RollChoice): RollPart[] {
  const penalty = woundPenalty(sheet.wound_track, sheet.effective.health_max);
  if (choice.traits.length > 0) {
    const traits = choice.traits.map((key) => ({ key, value: character.npc?.[key] ?? 0 }));
    return [...traits, ...bonusParts(choice, penalty)];
  }
  if (choice.attribute === null) {
    return [];
  }
  const supernatural: RollPart[] = choice.supernatural
    ? [{ key: "supernatural", value: character.supernatural_level }]
    : [];
  const parts: RollPart[] = [{ key: choice.attribute, value: sheet.attributes[choice.attribute] }];
  const second = choice.second;
  if (second !== null) {
    const value = isAttribute(second) ? sheet.attributes[second] : sheet.skills[second];
    parts.push({ key: second, value });
    if (!isAttribute(second) && value === 0) {
      parts.push({ key: "unskilled", value: unskilledPenalty(second) });
    }
  }
  return [...parts, ...supernatural, ...bonusParts(choice, penalty)];
}

/** Ajoute ou retire un trait de PNJ simplifié de la réserve. */
export function toggleNpcTrait(choice: RollChoice, name: NpcTrait): RollChoice {
  const traits = choice.traits.includes(name)
    ? choice.traits.filter((trait) => trait !== name)
    : [...choice.traits, name];
  return { ...choice, traits, attribute: null, second: null };
}

/**
 * Sélection après un clic sur un trait : le premier attribut, puis la
 * compétence ou le second attribut ; un nouveau clic sur un trait choisi le retire.
 */
export function pickTrait(choice: RollChoice, name: AttributeName | SkillName): RollChoice {
  if (choice.attribute === name) {
    return { ...choice, attribute: null };
  }
  if (choice.second === name) {
    return { ...choice, second: null };
  }
  if (choice.attribute === null && isAttribute(name)) {
    return { ...choice, attribute: name, traits: [] };
  }
  return { ...choice, second: name, traits: [] };
}

/** Traits proposés dans la recette hors attributs et compétences. */
export const SPECIAL_PARTS = ["entry_level", "weapon_bonus"] as const;

/**
 * Valeur actuelle d'un trait de recette : attribut ou compétence de la fiche,
 * niveau d'Avantage surnaturel (recto), niveau ou bonus de l'élément.
 */
export function traitValue(
  character: Character,
  sheet: Sheet,
  key: string,
  entry: Entry | undefined,
): number {
  if (key === "supernatural") {
    return character.supernatural_level;
  }
  if (key === "entry_level") {
    return entry?.level ?? 0;
  }
  if (key === "weapon_bonus") {
    return entry?.damage_modifier ?? 0;
  }
  return isAttribute(key) ? sheet.attributes[key] : (sheet.skills[key as SkillName] ?? 0);
}

/** Réserve d'un pouvoir, d'une arme ou d'un atout, avec le malus et le bonus du MJ. */
export function recipeParts(
  character: Character,
  sheet: Sheet,
  entry: Entry,
  adjust: { readonly malus: number; readonly bonus: number },
): RollPart[] {
  const recipe = entry.roll;
  if (recipe == null) {
    return [];
  }
  const parts: RollPart[] = [];
  // L'Avantage surnaturel ne se choisit pas : il est ajouté à tout pouvoir.
  for (const key of recipe.parts.filter((part) => part !== "supernatural")) {
    const value = traitValue(character, sheet, key, entry);
    parts.push({ key, value });
    const special = (SPECIAL_PARTS as readonly string[]).includes(key);
    if (!special && !isAttribute(key) && value === 0) {
      parts.push({ key: "unskilled", value: unskilledPenalty(key as SkillName) });
    }
  }
  if (entry.kind === "power") {
    parts.push({ key: "supernatural", value: character.supernatural_level });
  }
  if (recipe.bonus !== 0) {
    parts.push({ key: "bonus", value: recipe.bonus });
  }
  const penalty = woundPenalty(sheet.wound_track, sheet.effective.health_max);
  return [...parts, ...bonusParts({ ...EMPTY_CHOICE, ...adjust }, penalty)];
}

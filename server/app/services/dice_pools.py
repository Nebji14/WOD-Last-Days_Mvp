"""Composition de la réserve d'un jet tiré d'une feuille.

Attribut et compétence choisis sur la fiche, recette d'un pouvoir, d'une arme
ou d'un atout, initiative, jet pour rester conscient, traits d'un PNJ
simplifié (un ou plusieurs) : le malus de blessure, le malus ou bonus du MJ
et, sur demande, l'Avantage surnaturel s'y ajoutent.
"""

from dataclasses import dataclass
from uuid import UUID

from app.domain.character import Character, Entry, Sheet
from app.domain.dice import (
    NPC_TRAITS,
    DiceRuleError,
    PoolOptions,
    PoolPart,
    RollKind,
    bonus_parts,
    pool_parts,
    supernatural_part,
)
from app.domain.recipes import RollRecipe, recipe_parts
from app.domain.wounds import wound_penalty


@dataclass(frozen=True, slots=True)
class RollInput:
    """Demande de jet validée, transmise par la route."""

    kind: RollKind
    options: PoolOptions
    character_id: UUID | None = None
    sheet_id: UUID | None = None
    attribute: str | None = None
    second: str | None = None
    trait: str | None = None
    traits: tuple[str, ...] = ()
    dice: int | None = None
    entry_id: UUID | None = None
    secret: bool = False
    audible: bool = False


def entry_of(sheet: Sheet, request: RollInput) -> Entry | None:
    """Pouvoir, arme ou atout lancé ; ``None`` pour un autre jet.

    Raises:
        DiceRuleError: si l'élément n'est pas sur cette forme.
    """
    if request.kind is not RollKind.ENTRY:
        return None
    entry = next((e for e in sheet.entries if e.id == request.entry_id), None)
    if entry is None:
        raise DiceRuleError("entry")
    return entry


def compose_pool(
    character: Character, sheet: Sheet, request: RollInput, entry: Entry | None
) -> tuple[list[PoolPart], int]:
    """Réserve du jet et, pour l'initiative, la valeur ajoutée au dé."""
    options = request.options
    penalty = wound_penalty(sheet.wound_track, sheet.numbers["health_max"])
    if entry is not None:
        recipe = RollRecipe.from_data(entry.roll)
        if recipe is None:
            raise DiceRuleError("recipe")
        parts = recipe_parts(recipe, sheet.traits, character.supernatural_level, entry)
        if all(part.key != "supernatural" for part in parts):
            parts = [*parts, *supernatural_part(options, character.supernatural_level)]
        return [*parts, *bonus_parts(options, penalty)], 0
    reflex = request.kind in (RollKind.INITIATIVE, RollKind.CONSCIOUSNESS)
    if reflex and (options.willpower or options.specialty):
        raise DiceRuleError("options")
    if request.kind is RollKind.INITIATIVE:
        base = sheet.numbers["initiative"]
        return [PoolPart("initiative", base), *bonus_parts(PoolOptions(), penalty)], base
    if request.kind is RollKind.CONSCIOUSNESS:
        # Le malus de blessure ne s'applique pas à ce jet.
        stamina = PoolPart("stamina", sheet.traits["stamina"])
        adjust = PoolOptions(modifier=options.modifier, gm_bonus=options.gm_bonus)
        return [stamina, *bonus_parts(adjust, 0)], 0
    if request.kind is RollKind.TRAIT:
        return [*npc_trait_parts(character, request), *bonus_parts(options, penalty)], 0
    if character.npc is not None and character.npc.is_simplified:
        raise DiceRuleError("trait")
    attribute = request.attribute or ""
    parts = pool_parts(sheet.traits, attribute, request.second, options, penalty)
    return [*parts, *supernatural_part(options, character.supernatural_level)], 0


def npc_trait_parts(character: Character, request: RollInput) -> list[PoolPart]:
    """Puissance, Finesse et Résilience choisies pour le jet d'un PNJ simplifié.

    Raises:
        DiceRuleError: hors PNJ simplifié, pour un trait inconnu ou répété.
    """
    profile = character.npc
    names = request.traits or ((request.trait,) if request.trait is not None else ())
    valid = names and len(set(names)) == len(names) and all(n in NPC_TRAITS for n in names)
    if profile is None or not profile.is_simplified or not valid:
        raise DiceRuleError("trait")
    return [PoolPart(name, getattr(profile, name) or 0) for name in names]

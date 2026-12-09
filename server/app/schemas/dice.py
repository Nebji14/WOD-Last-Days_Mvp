"""Modèles d'entrée et de sortie des jets de dés."""

from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.domain.accounts import Role
from app.domain.dice import (
    FREE_POOL_MAX,
    GM_BONUS_MAX,
    MODIFIER_MAX,
    MODIFIER_MIN,
    RollKind,
)
from app.domain.dice_roll import DiceRoll, roll_detail

_TRAIT_MAX_LENGTH = 32


class RollRequest(BaseModel):
    """Demande de jet.

    Attributs:
        attribute, second: attribut, puis compétence ou second attribut
            (jet ``pool``).
        trait: Puissance, Finesse ou Résilience (jet ``trait`` d'un PNJ simplifié).
        traits: plusieurs de ces traits additionnés ; remplace ``trait``.
        supernatural: l'Avantage surnaturel s'ajoute à la réserve.
        dice: nombre de dés d'un jet libre du MJ.
        entry_id: pouvoir, arme ou atout dont la recette compose la réserve.
        secret: jet du MJ montré au MJ seul.
        audible: jet secret dont les autres entendent les dés, sans rien en voir.
    """

    model_config = ConfigDict(extra="forbid")

    kind: RollKind
    character_id: UUID | None = None
    sheet_id: UUID | None = None
    attribute: str | None = Field(default=None, max_length=_TRAIT_MAX_LENGTH)
    second: str | None = Field(default=None, max_length=_TRAIT_MAX_LENGTH)
    trait: str | None = Field(default=None, max_length=_TRAIT_MAX_LENGTH)
    traits: list[Annotated[str, Field(max_length=_TRAIT_MAX_LENGTH)]] = Field(
        default_factory=list, max_length=3
    )
    dice: int | None = Field(default=None, ge=1, le=FREE_POOL_MAX)
    entry_id: UUID | None = None
    specialty: bool = False
    willpower: bool = False
    supernatural: bool = False
    modifier: int = Field(default=0, ge=MODIFIER_MIN, le=MODIFIER_MAX)
    gm_bonus: int = Field(default=0, ge=0, le=GM_BONUS_MAX)
    again: int = Field(default=10, ge=8, le=10)
    rote: bool = False
    secret: bool = False
    audible: bool = False


class RollPart(BaseModel):
    """Élément de la réserve."""

    key: str
    value: int


class RollResponse(BaseModel):
    """Jet tel qu'il est montré à la table et gardé dans le chat.

    Attributs:
        stages: faces de chaque vague ; la première est le lancer initial.
        pending: dés qui restent à relancer ; 0 quand le jet est terminé.
        outcome: issue du jet de réussites, ``None`` tant qu'il n'est pas terminé
            ou pour l'initiative.
        total: résultat d'un jet d'initiative.
        specialty: jet sous spécialité.
        doubled: nombre de dés qui ont compté deux réussites.
        portrait: image de la forme qui lance ; ``None`` pour celle du siège.
        follows: jet complété par ces dés de Volonté.
        prior_successes: réussites du jet complété.
    """

    id: UUID
    roller_id: UUID
    roller_role: Role
    roller_name: str
    character_id: UUID | None
    kind: RollKind
    parts: list[RollPart]
    chance: bool
    again: int
    rote: bool
    secret: bool
    stages: list[list[int]]
    pending: int
    successes: int
    specialty: bool = False
    doubled: int = 0
    outcome: str | None
    total: int | None
    label: str | None = None
    portrait: str | None = None
    follows: UUID | None = None
    prior_successes: int = 0

    @classmethod
    def from_roll(cls, roll: DiceRoll) -> "RollResponse":
        """Projette un jet du domaine."""
        return cls.model_validate(roll_detail(roll))

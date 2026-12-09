"""Jet de dés en cours ou terminé, et son détail montré à la table.

Module pur : aucun accès réseau ni base de données.
"""

from dataclasses import dataclass, replace
from typing import Any
from uuid import UUID, uuid4

from app.domain.accounts import Role
from app.domain.dice import (
    WILLPOWER_BONUS,
    DieRoller,
    Outcome,
    PoolPart,
    RollKind,
    count_successes,
    double_threshold,
    doubled_count,
    outcome,
    outcome_of,
    rerolls_after,
    roll_dice,
)

# Jets auxquels la Volonté peut s'ajouter après coup.
WILLPOWER_FOLLOWABLE = frozenset({RollKind.POOL, RollKind.TRAIT, RollKind.ENTRY})


@dataclass(frozen=True, slots=True)
class DiceRoll:
    """Jet en cours ou terminé, rejoué à l'identique sur tous les écrans.

    Attributs:
        roller_name: nom du personnage, ou du compte pour un jet libre du MJ.
        parts: composition de la réserve, affichée telle quelle.
        chance: réserve vide, lancée comme un dé de chance.
        stages: faces de chaque vague : le premier lancer, puis les relances.
        pending: dés qui restent à relancer ; 0 quand le jet est terminé.
        base: initiative ajoutée au dé, pour un jet d'initiative.
        secret: jet du MJ, montré au MJ seul.
        label: nom du pouvoir, de l'arme ou de l'atout lancé.
        specialty: jet sous spécialité : les dés au seuil comptent double.
        audible: jet secret dont la table entend les dés sans rien en voir.
        portrait: image de la forme qui lance ; ``None`` pour celle du siège.
        follows: jet complété par ces dés de Volonté ; ``None`` sinon.
        prior: réussites du jet complété, ajoutées à celles de la Volonté.
        sheet_id: forme qui lance, pour dépenser sa Volonté après coup.
    """

    id: UUID
    roller_id: UUID
    roller_role: Role
    roller_name: str
    character_id: UUID | None
    kind: RollKind
    parts: list[PoolPart]
    chance: bool
    again: int
    rote: bool
    secret: bool
    stages: list[list[int]]
    pending: int
    base: int = 0
    label: str | None = None
    specialty: bool = False
    audible: bool = False
    portrait: str | None = None
    follows: UUID | None = None
    prior: int = 0
    sheet_id: UUID | None = None

    @property
    def finished(self) -> bool:
        """Plus aucun dé à relancer."""
        return self.pending == 0

    @property
    def doubled_from(self) -> int | None:
        """Face à partir de laquelle un dé compte double ; ``None`` sans spécialité."""
        return double_threshold(self.again, self.specialty, self.chance)

    @property
    def doubled(self) -> int:
        """Nombre de dés qui ont compté deux réussites."""
        return doubled_count(self.stages, self.doubled_from)

    @property
    def successes(self) -> int:
        """Réussites totales ; sans objet pour l'initiative."""
        return count_successes(self.stages, self.chance, self.doubled_from)

    @property
    def total(self) -> int | None:
        """Résultat d'initiative : la valeur plus le dé ; ``None`` pour les autres jets."""
        if self.kind is not RollKind.INITIATIVE:
            return None
        penalty = sum(part.value for part in self.parts if part.key == "wounds")
        return self.base + penalty + sum(self.stages[0])

    @property
    def accepts_willpower(self) -> bool:
        """La Volonté peut encore s'ajouter : jet de réserve sans Volonté ni dé de chance."""
        return (
            self.kind in WILLPOWER_FOLLOWABLE
            and not self.chance
            and self.character_id is not None
            and all(part.key != "willpower" for part in self.parts)
        )


def roll_outcome(roll: DiceRoll) -> Outcome | None:
    """Issue d'un jet terminé ; ``None`` en cours ou pour l'initiative.

    Les dés de Volonté ajoutés après coup s'additionnent au jet qu'ils complètent.
    """
    if not roll.finished or roll.kind is RollKind.INITIATIVE:
        return None
    if roll.kind is RollKind.WILLPOWER:
        return outcome_of(roll.prior + roll.successes)
    return outcome(roll.stages, roll.chance, roll.doubled_from)


def roll_detail(roll: DiceRoll) -> dict[str, Any]:
    """Détail d'un jet, prêt pour le JSON : rejoué à la table et gardé dans le chat.

    ``outcome`` reste ``None`` tant que le jet n'est pas terminé, et pour l'initiative.
    """
    result = roll_outcome(roll)
    return {
        "id": str(roll.id),
        "roller_id": str(roll.roller_id),
        "roller_role": roll.roller_role.value,
        "roller_name": roll.roller_name,
        "character_id": None if roll.character_id is None else str(roll.character_id),
        "kind": roll.kind.value,
        "parts": [{"key": part.key, "value": part.value} for part in roll.parts],
        "chance": roll.chance,
        "again": roll.again,
        "rote": roll.rote,
        "secret": roll.secret,
        "stages": [list(faces) for faces in roll.stages],
        "pending": roll.pending,
        "successes": roll.successes,
        "specialty": roll.specialty,
        "doubled": roll.doubled,
        "outcome": result.value if result is not None else None,
        "total": roll.total,
        "label": roll.label,
        "portrait": roll.portrait,
        "follows": None if roll.follows is None else str(roll.follows),
        "prior_successes": roll.prior,
    }


def willpower_follow_up(roll: DiceRoll, roll_die: DieRoller) -> DiceRoll:
    """Lance les dés de Volonté ajoutés à ``roll``, avec ses options.

    Leurs réussites s'ajouteront à celles du jet complété.
    """
    faces = roll_dice(WILLPOWER_BONUS, roll_die)
    pending = rerolls_after(faces, roll.again, roll.rote, False, roll.specialty)
    return replace(
        roll,
        id=uuid4(),
        kind=RollKind.WILLPOWER,
        parts=[PoolPart("willpower", WILLPOWER_BONUS)],
        chance=False,
        stages=[faces],
        pending=pending,
        base=0,
        follows=roll.id,
        prior=roll.successes,
    )


def roll_summary(roll: DiceRoll) -> str:
    """Texte du message de chat : il sert de repli au détail affiché par le client."""
    who = roll.roller_name if roll.label is None else f"{roll.roller_name} · {roll.label}"
    if roll.total is not None:
        return f"{who} · initiative {roll.total}"
    if roll.kind is RollKind.WILLPOWER:
        total = roll.prior + roll.successes
        plural = "s" if total > 1 else ""
        return f"{who} · Volonté +{roll.successes} · total {total} réussite{plural}"
    successes = roll.successes
    plural = "s" if successes > 1 else ""
    summary = f"{who} · {successes} réussite{plural}"
    if roll.doubled:
        doubled_plural = "s" if roll.doubled > 1 else ""
        summary += f" ({roll.doubled} dé{doubled_plural} compté{doubled_plural} double)"
    return summary

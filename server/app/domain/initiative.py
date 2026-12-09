"""Ordre d'initiative d'un combat.

Module pur. Chaque personnage garde son dernier jet d'initiative ; l'ordre va
du plus haut total au plus bas, et à égalité l'ordre d'arrivée des jets décide.
"""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True, slots=True)
class InitiativeEntry:
    """Jet d'initiative d'un personnage.

    Attributs:
        name: nom du personnage.
        total: valeur d'initiative plus le dé.
        is_npc: personnage du MJ.
        portrait: image de la forme qui a lancé ; ``None`` sans image visible.
        order: rang d'arrivée, pour départager les égalités.
    """

    character_id: UUID
    name: str
    total: int
    is_npc: bool
    portrait: str | None
    order: int


def record(entries: list[InitiativeEntry], entry: InitiativeEntry) -> list[InitiativeEntry]:
    """Retient le jet, en remplaçant le précédent du même personnage."""
    kept = [known for known in entries if known.character_id != entry.character_id]
    return [*kept, entry]


def ranked(entries: list[InitiativeEntry]) -> list[InitiativeEntry]:
    """Ordre du tour : total décroissant, puis premier arrivé."""
    return sorted(entries, key=lambda entry: (-entry.total, entry.order))

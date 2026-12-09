"""Encart d'initiative de la table.

Les jets d'initiative s'accumulent ; le MJ voit la liste se remplir, puis
l'affiche à toute la table quand chacun a lancé, fait passer la main d'un
personnage à l'autre, et la ferme à la fin du combat. Tant qu'elle n'est pas
affichée, les joueurs n'en voient rien. L'état vit en mémoire du serveur : un
redémarrage le vide, comme la musique.
"""

from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

from app.core.errors import AppError, ErrorCode
from app.domain.accounts import Account, Role
from app.domain.dice import RollKind
from app.domain.dice_roll import DiceRoll
from app.domain.initiative import InitiativeEntry, following, ranked, record


class InitiativeBroadcaster(Protocol):
    """Signale un changement de l'encart ; chacun le relit selon ses droits."""

    async def initiative_changed(self) -> None: ...


@dataclass(frozen=True, slots=True)
class InitiativeView:
    """Encart tel qu'un participant le voit : vide pour un joueur avant l'affichage.

    Attributs:
        active_id: personnage dont c'est le tour ; ``None`` avant l'affichage.
    """

    shown: bool
    entries: list[InitiativeEntry]
    active_id: UUID | None


class InitiativeService:
    """Tient la liste des jets d'initiative, son affichage et le tour en cours.

    Args:
        broadcaster: diffusion du changement à la table.
    """

    def __init__(self, broadcaster: InitiativeBroadcaster) -> None:
        self._broadcaster = broadcaster
        self._entries: list[InitiativeEntry] = []
        self._shown = False
        self._active: UUID | None = None
        self._arrivals = 0

    def view(self, viewer: Account) -> InitiativeView:
        """Retourne l'encart : la liste en cours pour le MJ, l'encart affiché pour tous."""
        if viewer.role is Role.GM or self._shown:
            return InitiativeView(self._shown, ranked(self._entries), self._active)
        return InitiativeView(False, [], None)

    async def roll_finished(self, roll: DiceRoll) -> None:
        """Retient un jet d'initiative terminé ; les autres jets sont ignorés."""
        if roll.kind is not RollKind.INITIATIVE or roll.character_id is None or roll.total is None:
            return
        self._arrivals += 1
        entry = InitiativeEntry(
            character_id=roll.character_id,
            name=roll.roller_name,
            total=roll.total,
            is_npc=roll.roller_role is Role.GM,
            portrait=None if roll.secret else roll.portrait,
            order=self._arrivals,
        )
        self._entries = record(self._entries, entry)
        await self._broadcaster.initiative_changed()

    async def show(self, actor: Account) -> None:
        """Affiche l'ordre à toute la table ; la main va au premier.

        Raises:
            AppError: ``forbidden`` pour un joueur.
        """
        _require_gm(actor)
        self._shown = True
        self._active = following(ranked(self._entries), None)
        await self._broadcaster.initiative_changed()

    async def advance(self, actor: Account) -> None:
        """Passe la main au personnage suivant, puis revient au premier après le dernier.

        Raises:
            AppError: ``forbidden`` pour un joueur.
        """
        _require_gm(actor)
        self._active = following(ranked(self._entries), self._active)
        await self._broadcaster.initiative_changed()

    async def select(self, actor: Account, character_id: UUID) -> None:
        """Donne la main à un personnage précis de la liste.

        Raises:
            AppError: ``forbidden`` pour un joueur, ``not_found`` hors de la liste.
        """
        _require_gm(actor)
        if all(entry.character_id != character_id for entry in self._entries):
            raise AppError(
                ErrorCode.NOT_FOUND, "Personnage absent de l'initiative.", status_code=404
            )
        self._active = character_id
        await self._broadcaster.initiative_changed()

    async def close(self, actor: Account) -> None:
        """Ferme l'encart et oublie les jets : le prochain combat repart de zéro.

        Raises:
            AppError: ``forbidden`` pour un joueur.
        """
        _require_gm(actor)
        self._entries = []
        self._shown = False
        self._active = None
        await self._broadcaster.initiative_changed()


def _require_gm(actor: Account) -> None:
    if actor.role is not Role.GM:
        raise AppError(ErrorCode.FORBIDDEN, "Réservé au MJ.", status_code=403)

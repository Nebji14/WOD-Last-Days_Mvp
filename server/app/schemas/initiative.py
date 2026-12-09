"""Modèles d'entrée et de sortie de l'encart d'initiative."""

from uuid import UUID

from pydantic import BaseModel

from app.services.initiative import InitiativeView


class InitiativeEntryResponse(BaseModel):
    """Ligne de l'encart, dans l'ordre du tour."""

    character_id: UUID
    name: str
    total: int
    is_npc: bool
    portrait: str | None


class InitiativeSelectRequest(BaseModel):
    """Personnage à qui le MJ donne la main."""

    character_id: UUID


class InitiativeResponse(BaseModel):
    """Encart d'initiative : affiché à tous, ou liste en cours pour le MJ.

    ``active_id`` désigne le personnage dont c'est le tour.
    """

    shown: bool
    entries: list[InitiativeEntryResponse]
    active_id: UUID | None

    @classmethod
    def from_view(cls, view: InitiativeView) -> "InitiativeResponse":
        """Projette la vue d'un participant."""
        return cls(
            shown=view.shown,
            entries=[
                InitiativeEntryResponse(
                    character_id=entry.character_id,
                    name=entry.name,
                    total=entry.total,
                    is_npc=entry.is_npc,
                    portrait=entry.portrait,
                )
                for entry in view.entries
            ],
            active_id=view.active_id,
        )

"""Routes de l'encart d'initiative. L'affichage et la fermeture sont réservés au MJ."""

from fastapi import APIRouter, status

from app.api.deps import ContainerDep, CurrentAccount
from app.schemas.initiative import InitiativeResponse

router = APIRouter(prefix="/api/initiative", tags=["initiative"])


@router.get("")
async def current(container: ContainerDep, account: CurrentAccount) -> InitiativeResponse:
    """Retourne l'encart tel que le lecteur peut le voir."""
    return InitiativeResponse.from_view(container.initiative_service.view(account))


@router.post("/show", status_code=status.HTTP_204_NO_CONTENT)
async def show(container: ContainerDep, account: CurrentAccount) -> None:
    """Affiche l'ordre d'initiative à toute la table."""
    await container.initiative_service.show(account)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def close(container: ContainerDep, account: CurrentAccount) -> None:
    """Ferme l'encart et efface les jets."""
    await container.initiative_service.close(account)

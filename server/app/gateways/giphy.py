"""Client de l'API GIPHY : recherche de GIF pour le chat.

Seules les adresses servies par GIPHY sont retenues, pour que le chat n'affiche
jamais une image venue d'ailleurs. Les erreurs ne journalisent ni la clé ni la
recherche saisie.
"""

import logging
from dataclasses import dataclass
from typing import Any

import httpx

from app.core.config import Settings
from app.domain.gifs import is_gif_url

logger = logging.getLogger(__name__)

_BASE_URL = "https://api.giphy.com/v1/gifs"
_TIMEOUT_SECONDS = 8.0
_RESULT_COUNT = 24
_RATING = "pg-13"
_LANGUAGE = "fr"


class GifSourceError(Exception):
    """La source de GIF est injoignable ou a refusé la demande."""


class GifNotConfiguredError(GifSourceError):
    """Aucune clé d'accès n'est configurée."""


@dataclass(frozen=True, slots=True)
class Gif:
    """GIF proposé au choix : adresse à envoyer, aperçu léger et dimensions."""

    id: str
    title: str
    url: str
    preview: str
    width: int
    height: int


class GiphyGateway:
    """Recherche de GIF.

    Args:
        settings: configuration du serveur (clé d'accès).
        client: client HTTP partagé, fermé par l'application à l'arrêt.
    """

    def __init__(self, settings: Settings, client: httpx.AsyncClient) -> None:
        self._key = settings.giphy_api_key.get_secret_value()
        self._client = client

    async def search(self, query: str) -> list[Gif]:
        """Cherche des GIF par texte ; sans texte, retourne les GIF du moment.

        Raises:
            GifSourceError: si la recherche échoue.
        """
        if not self._key:
            raise GifNotConfiguredError
        params = {"api_key": self._key, "limit": str(_RESULT_COUNT), "rating": _RATING}
        if query:
            path = "/search"
            params |= {"q": query, "lang": _LANGUAGE}
        else:
            path = "/trending"
        try:
            response = await self._client.get(
                f"{_BASE_URL}{path}", params=params, timeout=_TIMEOUT_SECONDS
            )
            data = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            logger.error("Source de GIF injoignable", extra={"error": type(exc).__name__})
            raise GifSourceError from None
        if not response.is_success or not isinstance(data, dict):
            logger.error("Source de GIF en erreur", extra={"status": response.status_code})
            raise GifSourceError
        items = data.get("data")
        if not isinstance(items, list):
            return []
        return [gif for item in items if isinstance(item, dict) and (gif := _gif(item))]


def _gif(item: dict[str, Any]) -> Gif | None:
    """Convertit un résultat ; ``None`` s'il est incomplet ou hors de GIPHY."""
    try:
        images = item["images"]
        full = images["fixed_height"]
        preview = images.get("fixed_height_small") or full
        url = str(full["url"])
        preview_url = str(preview["url"])
        gif = Gif(
            id=str(item["id"]),
            title=str(item.get("title") or "")[:120],
            url=url,
            preview=preview_url,
            width=int(full["width"]),
            height=int(full["height"]),
        )
    except (KeyError, TypeError, ValueError):
        return None
    return gif if is_gif_url(gif.url) and is_gif_url(gif.preview) else None

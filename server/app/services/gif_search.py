"""Recherche de GIF pour le chat, gardée en mémoire une heure.

Une même recherche relancée par plusieurs joueurs ne coûte qu'un appel à la
source, dont l'offre gratuite limite le nombre d'appels par heure.
"""

import time
from collections.abc import Callable
from typing import Protocol

from app.core.errors import AppError, ErrorCode
from app.gateways.giphy import Gif, GifNotConfiguredError, GifSourceError
from app.services.ttl_cache import TtlCache

_TTL_SECONDS = 3600.0
_MAX_SEARCHES = 300


class GifSource(Protocol):
    """Source de GIF attendue par le service."""

    async def search(self, query: str) -> list[Gif]: ...


class GifSearchService:
    """Cherche des GIF et retient les réponses.

    Args:
        source: source de GIF.
        clock: horloge monotone, remplaçable dans les tests.
    """

    def __init__(self, source: GifSource, clock: Callable[[], float] = time.monotonic) -> None:
        self._source = source
        self._cache: TtlCache[list[Gif]] = TtlCache(_MAX_SEARCHES, _TTL_SECONDS, clock)

    async def search(self, query: str) -> list[Gif]:
        """Cherche des GIF ; une recherche vide donne les GIF du moment.

        Raises:
            AppError: ``gifs_not_configured`` sans clé, ``service_unavailable``
                si la source ne répond pas.
        """
        key = " ".join(query.lower().split())
        cached = self._cache.get(key)
        if cached is not None:
            return cached
        try:
            gifs = await self._source.search(key)
        except GifNotConfiguredError:
            raise AppError(
                ErrorCode.GIFS_NOT_CONFIGURED, "GIF non configurés.", status_code=503
            ) from None
        except GifSourceError:
            raise AppError(
                ErrorCode.SERVICE_UNAVAILABLE, "Service indisponible.", status_code=503
            ) from None
        self._cache.put(key, gifs)
        return gifs

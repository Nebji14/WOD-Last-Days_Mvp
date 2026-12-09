"""Adresses de GIF acceptées dans le chat.

Module pur. Seuls les GIF hébergés par GIPHY sont affichés en image : le
navigateur n'en charge pas d'autres (politique de sécurité du contenu).
"""

import re

_GIF_URL = re.compile(r"^https://(media\d?|i)\.giphy\.com/[A-Za-z0-9/._-]+$")


def is_gif_url(url: str) -> bool:
    """Indique si ``url`` désigne un GIF servi par GIPHY, en HTTPS."""
    return len(url) <= 500 and _GIF_URL.match(url.split("?", 1)[0]) is not None

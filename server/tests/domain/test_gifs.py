"""Adresses de GIF acceptées dans le chat."""

import pytest

from app.domain.gifs import is_gif_url


@pytest.mark.parametrize(
    "url",
    [
        "https://media.giphy.com/media/abc123/giphy.gif",
        "https://media2.giphy.com/media/v1.Y2lk/abc/200.gif?cid=1&rid=200.gif",
        "https://i.giphy.com/abc.webp",
    ],
)
def test_giphy_urls_are_accepted(url: str) -> None:
    assert is_gif_url(url)


@pytest.mark.parametrize(
    "url",
    [
        "http://media.giphy.com/media/abc/giphy.gif",
        "https://evil.example/giphy.gif",
        "https://media.giphy.com.evil.example/a.gif",
        "javascript:alert(1)",
    ],
)
def test_other_urls_are_refused(url: str) -> None:
    assert not is_gif_url(url)

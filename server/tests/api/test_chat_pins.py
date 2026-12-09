"""Routes du chat : rubrique du MJ, épingles et recherche de GIF."""

from uuid import uuid4

from httpx import Response

from tests.api.helpers import Actor, error_code, game_master, player
from tests.conftest import TestContext


def _send(actor: Actor, body: str = "Bonsoir.", channel: str | None = None) -> Response:
    payload: dict[str, str] = {"client_token": str(uuid4()), "body": body}
    if channel is not None:
        payload["channel"] = channel
    return actor.request("POST", "/api/chat/messages", json=payload)


def _pins(actor: Actor) -> dict[str, list[dict[str, object]]]:
    response = actor.request("GET", "/api/chat/pins")
    assert response.status_code == 200
    data: dict[str, list[dict[str, object]]] = response.json()
    return data


# --- Rubrique du MJ ----------------------------------------------------------------------


def test_gm_writes_in_his_channel_and_everyone_reads_it(ctx: TestContext) -> None:
    gm, lea = game_master(ctx), player(ctx, "lea.vale")

    sent = _send(gm, "Rendez-vous à minuit.", channel="gm")

    assert sent.status_code == 201
    assert sent.json()["channel"] == "gm"
    gm_history = lea.request("GET", "/api/chat/messages?channel=gm").json()["messages"]
    assert [m["body"] for m in gm_history] == ["Rendez-vous à minuit."]
    table = lea.request("GET", "/api/chat/messages").json()["messages"]
    assert table == []


def test_player_cannot_write_in_gm_channel(ctx: TestContext) -> None:
    lea = player(ctx, "lea.vale")

    refused = _send(lea, channel="gm")

    assert refused.status_code == 403
    assert error_code(refused) == "forbidden"


def test_unknown_channel_is_rejected(ctx: TestContext) -> None:
    assert _send(player(ctx, "lea.vale"), channel="secret").status_code == 422


# --- Épingles ----------------------------------------------------------------------------


def test_player_pin_is_seen_by_him_only(ctx: TestContext) -> None:
    lea, tom = player(ctx, "lea.vale"), player(ctx, "tom.marsh")
    message_id = _send(tom, "Indice : la cave.").json()["id"]

    assert lea.request("PUT", f"/api/chat/messages/{message_id}/pin").status_code == 204

    assert [m["id"] for m in _pins(lea)["mine"]] == [message_id]
    assert _pins(lea)["shared"] == []
    assert _pins(tom) == {"shared": [], "mine": []}


def test_gm_pin_is_shared_until_he_unpins(ctx: TestContext) -> None:
    gm, lea = game_master(ctx), player(ctx, "lea.vale")
    message_id = _send(lea, "Le code est 1987.").json()["id"]

    assert gm.request("PUT", f"/api/chat/messages/{message_id}/pin").status_code == 204
    shared = _pins(lea)["shared"]
    assert [m["id"] for m in shared] == [message_id]
    assert shared[0]["pinned"] is True

    assert gm.request("DELETE", f"/api/chat/messages/{message_id}/pin").status_code == 204
    assert _pins(lea)["shared"] == []


def test_player_cannot_unpin_a_shared_pin(ctx: TestContext) -> None:
    gm, lea = game_master(ctx), player(ctx, "lea.vale")
    message_id = _send(gm, "Règle de la maison.").json()["id"]
    gm.request("PUT", f"/api/chat/messages/{message_id}/pin")

    lea.request("DELETE", f"/api/chat/messages/{message_id}/pin")

    assert [m["id"] for m in _pins(lea)["shared"]] == [message_id]


def test_deleted_message_leaves_the_pins(ctx: TestContext) -> None:
    gm, lea = game_master(ctx), player(ctx, "lea.vale")
    message_id = _send(lea).json()["id"]
    gm.request("PUT", f"/api/chat/messages/{message_id}/pin")
    lea.request("PUT", f"/api/chat/messages/{message_id}/pin")

    lea.request("DELETE", f"/api/chat/messages/{message_id}")

    assert _pins(lea) == {"shared": [], "mine": []}
    refused = lea.request("PUT", f"/api/chat/messages/{message_id}/pin")
    assert error_code(refused) == "message_deleted"


def test_pinning_an_unknown_message_is_not_found(ctx: TestContext) -> None:
    response = player(ctx, "lea.vale").request("PUT", f"/api/chat/messages/{uuid4()}/pin")

    assert response.status_code == 404


# --- GIF ---------------------------------------------------------------------------------


def test_gif_search_returns_giphy_results(ctx: TestContext) -> None:
    response = player(ctx, "lea.vale").request("GET", "/api/chat/gifs?q=Zombie")

    assert response.status_code == 200
    assert response.json()[0]["url"] == "https://media.giphy.com/media/zombie/giphy.gif"


def test_gif_search_requires_a_session(ctx: TestContext) -> None:
    assert ctx.client.get("/api/chat/gifs").status_code == 401

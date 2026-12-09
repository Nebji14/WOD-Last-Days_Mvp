"""Routes du chat : échanges privés à deux, lus et reçus par leurs seuls participants."""

from collections.abc import Callable, Iterator
from contextlib import ExitStack
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import Response
from starlette.testclient import WebSocketTestSession

from tests.api.helpers import Actor, error_code, game_master, player
from tests.conftest import TestContext

Connect = Callable[[Actor], WebSocketTestSession]


@pytest.fixture
def connect(ctx: TestContext) -> Iterator[Connect]:
    """Ouvre des connexions authentifiées, toutes refermées à la fin du test."""
    with ExitStack() as stack:

        def _open(actor: Actor) -> WebSocketTestSession:
            session = stack.enter_context(ctx.client.websocket_connect("/ws"))
            session.send_json({"type": "auth", "ticket": actor.ticket()})
            return session

        yield _open


def _next(session: WebSocketTestSession, event_type: str) -> dict[str, Any]:
    event: dict[str, Any] = session.receive_json()
    while event["type"] != event_type:
        event = session.receive_json()
    data: dict[str, Any] = event["data"]
    return data


def _whisper(author: Actor, to: UUID | str, body: str = "Entre nous.") -> Response:
    return author.request(
        "POST",
        "/api/chat/messages",
        json={
            "client_token": str(uuid4()),
            "body": body,
            "channel": "private",
            "recipient_id": str(to),
        },
    )


def _conversation(viewer: Actor, peer: UUID) -> list[str]:
    response = viewer.request("GET", f"/api/chat/messages?channel=private&peer={peer}")
    assert response.status_code == 200
    return [message["body"] for message in response.json()["messages"]]


def test_both_participants_read_the_conversation(ctx: TestContext) -> None:
    lea, tom = player(ctx, "lea.vale"), player(ctx, "tom.marsh")

    sent = _whisper(lea, tom.account_id, "Tu as vu le MJ sourire ?")
    _whisper(tom, lea.account_id, "Oui, mauvais signe.")

    assert sent.status_code == 201
    assert sent.json()["recipient_id"] == str(tom.account_id)
    expected = ["Tu as vu le MJ sourire ?", "Oui, mauvais signe."]
    assert _conversation(lea, tom.account_id) == expected
    assert _conversation(tom, lea.account_id) == expected


def test_others_and_gm_never_read_a_private_exchange(ctx: TestContext) -> None:
    gm = game_master(ctx)
    lea, tom, ana = player(ctx, "lea.vale"), player(ctx, "tom.marsh"), player(ctx, "ana.cole")
    _whisper(lea, tom.account_id)

    assert _conversation(ana, tom.account_id) == []
    assert _conversation(gm, lea.account_id) == []
    assert lea.request("GET", "/api/chat/messages").json()["messages"] == []


def test_private_message_needs_a_real_other_recipient(ctx: TestContext) -> None:
    lea = player(ctx, "lea.vale")
    missing = lea.request(
        "POST",
        "/api/chat/messages",
        json={"client_token": str(uuid4()), "body": "Allô ?", "channel": "private"},
    )

    assert error_code(missing) == "not_found"
    assert error_code(_whisper(lea, lea.account_id)) == "not_found"
    assert error_code(_whisper(lea, uuid4())) == "not_found"
    assert lea.request("GET", "/api/chat/messages?channel=private").status_code == 404


def test_only_the_author_edits_and_the_gm_cannot_moderate(ctx: TestContext) -> None:
    gm = game_master(ctx)
    lea, tom = player(ctx, "lea.vale"), player(ctx, "tom.marsh")
    message_id = _whisper(lea, tom.account_id).json()["id"]

    tom_edit = tom.request("PATCH", f"/api/chat/messages/{message_id}", json={"body": "Faux"})
    gm_delete = gm.request("DELETE", f"/api/chat/messages/{message_id}")
    lea_edit = lea.request("PATCH", f"/api/chat/messages/{message_id}", json={"body": "Corrigé"})

    assert error_code(tom_edit) == "forbidden"
    assert error_code(gm_delete) == "not_found"
    assert lea_edit.status_code == 200


def test_private_message_is_pinned_for_oneself_only(ctx: TestContext) -> None:
    gm = game_master(ctx)
    tom = player(ctx, "tom.marsh")
    message_id = _whisper(gm, tom.account_id, "Ton personnage entend un murmure.").json()["id"]

    assert gm.request("PUT", f"/api/chat/messages/{message_id}/pin").status_code == 204
    assert tom.request("PUT", f"/api/chat/messages/{message_id}/pin").status_code == 204

    assert gm.request("GET", "/api/chat/pins").json()["shared"] == []
    assert [m["id"] for m in tom.request("GET", "/api/chat/pins").json()["mine"]] == [message_id]


def test_private_message_reaches_its_two_participants_only(
    ctx: TestContext, connect: Connect
) -> None:
    gm = game_master(ctx)
    lea, tom = player(ctx, "lea.vale"), player(ctx, "tom.marsh")
    sockets = {actor.account_id: connect(actor) for actor in (gm, lea, tom)}

    whisper = _whisper(lea, tom.account_id).json()
    public = lea.request(
        "POST", "/api/chat/messages", json={"client_token": str(uuid4()), "body": "À tous."}
    ).json()

    assert _next(sockets[tom.account_id], "chat.message") == whisper
    assert _next(sockets[lea.account_id], "chat.message") == whisper
    assert _next(sockets[gm.account_id], "chat.message") == public

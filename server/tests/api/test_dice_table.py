"""Jets de dés vus de la table : image de la forme qui lance, jet secret entendu."""

from typing import Any

from tests.api.helpers import Actor, error_code, game_master, player
from tests.api.test_characters import create
from tests.api.test_portraits import add_form, get_portrait, portrait_of, put_portrait
from tests.conftest import TestContext


def _roll_with(actor: Actor, character: dict[str, Any], sheet_index: int) -> dict[str, Any]:
    payload = {
        "kind": "pool",
        "character_id": character["id"],
        "sheet_id": character["sheets"][sheet_index]["id"],
        "attribute": "strength",
        "second": "brawl",
    }
    response = actor.request("POST", "/api/dice/rolls", json=payload)
    assert response.status_code == 201, response.text
    roll: dict[str, Any] = response.json()
    return roll


# --- Image de la forme qui lance --------------------------------------------------------


def test_roll_carries_the_image_of_the_form_used(ctx: TestContext) -> None:
    lea = player(ctx, "lea.vale")
    character = create(lea)
    human = portrait_of(put_portrait(lea, character["sheets"][0]["id"]))
    with_wolf = add_form(lea, character["id"])
    wolf = portrait_of(put_portrait(lea, with_wolf["sheets"][1]["id"]), index=1)

    assert _roll_with(lea, with_wolf, 0)["portrait"] == human
    assert _roll_with(lea, with_wolf, 1)["portrait"] == wolf


def test_form_without_image_leaves_the_seat_image(ctx: TestContext) -> None:
    lea = player(ctx, "lea.vale")
    with_wolf = add_form(lea, create(lea)["id"])

    assert _roll_with(lea, with_wolf, 1)["portrait"] is None


def test_form_image_becomes_visible_once_rolled(ctx: TestContext) -> None:
    lea, ben = player(ctx, "lea.vale"), player(ctx, "ben")
    with_wolf = add_form(lea, create(lea)["id"])
    wolf = portrait_of(put_portrait(lea, with_wolf["sheets"][1]["id"]), index=1)
    assert get_portrait(ben, wolf).status_code == 404

    _roll_with(lea, with_wolf, 1)

    assert get_portrait(ben, wolf).status_code == 200


def test_secret_roll_keeps_the_form_image_hidden(ctx: TestContext) -> None:
    gm = game_master(ctx)
    lea, ben = player(ctx, "lea.vale"), player(ctx, "ben")
    with_wolf = add_form(lea, create(lea)["id"])
    wolf = portrait_of(put_portrait(lea, with_wolf["sheets"][1]["id"]), index=1)
    payload = {
        "kind": "pool",
        "character_id": with_wolf["id"],
        "sheet_id": with_wolf["sheets"][1]["id"],
        "attribute": "strength",
        "second": "brawl",
        "secret": True,
    }

    assert gm.request("POST", "/api/dice/rolls", json=payload).status_code == 201
    assert get_portrait(ben, wolf).status_code == 404


# --- Jet secret entendu -----------------------------------------------------------------


def test_audible_secret_roll_is_heard_without_being_seen(ctx: TestContext) -> None:
    gm = game_master(ctx)
    ben = player(ctx, "ben")
    with ctx.client.websocket_connect("/ws") as session:
        session.send_json({"type": "auth", "ticket": ben.ticket()})
        session.receive_json()

        payload = {"kind": "free", "dice": 4, "secret": True, "audible": True}
        assert gm.request("POST", "/api/dice/rolls", json=payload).status_code == 201

        heard = session.receive_json()

    assert heard == {"type": "dice.heard", "data": {"dice": 4}}


def test_audible_is_refused_on_a_roll_seen_by_all(ctx: TestContext) -> None:
    gm = game_master(ctx)

    response = gm.request(
        "POST", "/api/dice/rolls", json={"kind": "free", "dice": 3, "audible": True}
    )

    assert response.status_code == 422
    assert error_code(response) == "rule_violation"

"""Ordre d'initiative."""

from uuid import UUID, uuid4

from app.domain.initiative import InitiativeEntry, following, ranked, record


def _entry(total: int, order: int, character_id: UUID | None = None) -> InitiativeEntry:
    return InitiativeEntry(
        character_id=character_id or uuid4(),
        name=f"p{order}",
        total=total,
        is_npc=False,
        portrait=None,
        order=order,
    )


def test_highest_total_goes_first_and_ties_follow_arrival() -> None:
    first, second, third = _entry(7, 1), _entry(9, 2), _entry(7, 3)

    assert ranked([first, second, third]) == [second, first, third]


def test_a_new_roll_replaces_the_previous_one() -> None:
    character = uuid4()
    old, new = _entry(3, 1, character), _entry(8, 2, character)

    assert record([old], new) == [new]


def test_the_turn_goes_down_the_order_then_back_to_the_top() -> None:
    order = [_entry(9, 1), _entry(7, 2), _entry(5, 3)]
    first, second, third = (entry.character_id for entry in order)

    assert following(order, first) == second
    assert following(order, second) == third
    assert following(order, third) == first


def test_without_a_known_turn_the_first_one_acts() -> None:
    order = [_entry(9, 1), _entry(7, 2)]

    assert following(order, None) == order[0].character_id
    assert following(order, uuid4()) == order[0].character_id
    assert following([], None) is None

"""Ordre d'initiative."""

from uuid import UUID, uuid4

from app.domain.initiative import InitiativeEntry, ranked, record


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

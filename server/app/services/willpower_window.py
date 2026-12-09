"""Jets terminés qui acceptent encore la Volonté, pendant un court délai."""

import time
from collections.abc import Callable
from uuid import UUID

from app.domain.dice_roll import DiceRoll

# Délai pour ajouter la Volonté à un jet terminé ; l'écran en propose un peu moins.
WILLPOWER_WINDOW_SECONDS = 30.0


class WillpowerWindow:
    """Garde chaque jet éligible jusqu'à son échéance, puis l'oublie.

    Args:
        clock: horloge monotone, remplaçable dans les tests.
    """

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._rolls: dict[UUID, tuple[DiceRoll, float]] = {}

    def open(self, roll: DiceRoll) -> None:
        """Ouvre le délai d'un jet qui vient de se terminer, s'il s'y prête."""
        if roll.accepts_willpower:
            self._rolls[roll.id] = (roll, self._clock() + WILLPOWER_WINDOW_SECONDS)

    def peek(self, roll_id: UUID) -> DiceRoll | None:
        """Jet encore dans son délai, ``None`` sinon."""
        self._forget_expired()
        entry = self._rolls.get(roll_id)
        return None if entry is None else entry[0]

    def take(self, roll_id: UUID) -> DiceRoll | None:
        """Retire le jet : la Volonté ne s'y ajoute qu'une fois."""
        self._forget_expired()
        entry = self._rolls.pop(roll_id, None)
        return None if entry is None else entry[0]

    def _forget_expired(self) -> None:
        now = self._clock()
        for key in [key for key, (_, deadline) in self._rolls.items() if deadline < now]:
            del self._rolls[key]

"""Images de formes montrées à toute la table pendant un jet.

Une forme alternative reste secrète pour les autres joueurs. Quand son
personnage lance les dés avec elle, son image s'affiche devant tous : elle
devient lisible par tous, jusqu'au redémarrage du serveur. Au-delà, le jet
n'est plus rejoué, l'image n'a plus à être servie.
"""


class ShownPortraits:
    """Ensemble des images de formes déjà montrées à la table."""

    def __init__(self) -> None:
        self._paths: set[str] = set()

    def show(self, path: str) -> None:
        """Rend l'image lisible par tous les participants."""
        self._paths.add(path)

    def __contains__(self, path: object) -> bool:
        return path in self._paths

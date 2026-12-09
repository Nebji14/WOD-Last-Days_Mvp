"""Cas d'usage du chat : historique, envoi, modification, suppression, épingles.

Messages des joueurs et du MJ, modération par le MJ, rubrique réservée au MJ,
et échanges privés à deux, que seuls leurs deux participants lisent.
"""

from typing import Any, Protocol
from uuid import UUID

from app.core.errors import AppError, ErrorCode
from app.domain.accounts import Account
from app.domain.chat import (
    Channel,
    ChatMessage,
    UnknownRecipientError,
    can_edit_body,
    can_moderate,
    can_post,
    can_read,
    pins_for_everyone,
)


class MessageStore(Protocol):
    """Contrat d'accès aux messages attendu par le service."""

    async def get(self, message_id: UUID) -> ChatMessage | None: ...

    async def list_page(
        self, channel: Channel, before: int | None, limit: int
    ) -> list[ChatMessage]: ...

    async def list_private(
        self, viewer_id: UUID, peer_id: UUID, before: int | None, limit: int
    ) -> list[ChatMessage]: ...

    async def create(
        self,
        author_id: UUID,
        client_token: UUID,
        body: str,
        roll: dict[str, Any] | None = None,
        channel: Channel = Channel.TABLE,
        recipient_id: UUID | None = None,
    ) -> ChatMessage: ...

    async def update_body(self, message_id: UUID, body: str) -> ChatMessage | None: ...

    async def mark_deleted(self, message_id: UUID, deleted_by: UUID) -> ChatMessage | None: ...

    async def set_pinned(self, message_id: UUID, pinned: bool) -> ChatMessage | None: ...

    async def set_personal_pin(self, account_id: UUID, message_id: UUID, pinned: bool) -> None: ...

    async def list_pinned(
        self, account_id: UUID
    ) -> tuple[list[ChatMessage], list[ChatMessage]]: ...


class ChatBroadcaster(Protocol):
    """Diffusion en temps réel d'un message créé, modifié ou supprimé."""

    async def message_changed(self, message: ChatMessage) -> None: ...


def _not_found() -> AppError:
    return AppError(ErrorCode.NOT_FOUND, "Message introuvable.", status_code=404)


def _no_recipient() -> AppError:
    return AppError(ErrorCode.NOT_FOUND, "Destinataire introuvable.", status_code=404)


class ChatService:
    """Orchestre le dépôt des messages et leur diffusion à la table.

    Args:
        messages: dépôt des messages.
        broadcaster: diffusion en temps réel vers les participants connectés.
    """

    def __init__(self, messages: MessageStore, broadcaster: ChatBroadcaster) -> None:
        self._messages = messages
        self._broadcaster = broadcaster

    async def history(
        self,
        viewer: Account,
        channel: Channel,
        before: int | None,
        limit: int,
        peer_id: UUID | None = None,
    ) -> tuple[list[ChatMessage], bool]:
        """Retourne une page d'historique d'une rubrique.

        Args:
            before: position en deçà de laquelle chercher ; ``None`` pour la
                page la plus récente.
            limit: taille de la page.
            peer_id: l'autre participant d'un échange privé.

        Returns:
            Les messages dans l'ordre chronologique, et un indicateur signalant
            qu'il en existe de plus anciens.

        Raises:
            AppError: ``not_found`` pour un échange privé sans autre participant.
        """
        if channel is Channel.PRIVATE:
            if peer_id is None or peer_id == viewer.id:
                raise _no_recipient()
            page = await self._messages.list_private(viewer.id, peer_id, before, limit + 1)
        else:
            page = await self._messages.list_page(channel, before, limit + 1)
        has_more = len(page) > limit
        return list(reversed(page[:limit])), has_more

    async def send(
        self,
        author: Account,
        client_token: UUID,
        body: str,
        channel: Channel = Channel.TABLE,
        recipient_id: UUID | None = None,
    ) -> ChatMessage:
        """Envoie un message dans une rubrique et le diffuse.

        Un envoi rejoué avec le même ``client_token`` retourne le message déjà
        enregistré (nouvelle tentative après coupure, sans doublon).

        Raises:
            AppError: ``forbidden`` si un joueur écrit dans la rubrique du MJ,
                ``not_found`` si le destinataire d'un message privé manque ou
                n'existe pas.
        """
        if not can_post(author, channel):
            raise AppError(
                ErrorCode.FORBIDDEN, "Seul le MJ écrit dans cette rubrique.", status_code=403
            )
        private = channel is Channel.PRIVATE
        if private and (recipient_id is None or recipient_id == author.id):
            raise _no_recipient()
        try:
            message = await self._messages.create(
                author.id,
                client_token,
                body,
                channel=channel,
                recipient_id=recipient_id if private else None,
            )
        except UnknownRecipientError as error:
            raise _no_recipient() from error
        await self._broadcaster.message_changed(message)
        return message

    async def publish_roll(
        self, author_id: UUID, roll_id: UUID, body: str, roll: dict[str, Any]
    ) -> ChatMessage:
        """Publie le résultat d'un jet de dés terminé et le diffuse."""
        message = await self._messages.create(author_id, roll_id, body, roll)
        await self._broadcaster.message_changed(message)
        return message

    async def edit(self, actor: Account, message_id: UUID, body: str) -> ChatMessage:
        """Modifie un message et diffuse le changement.

        Raises:
            AppError: ``not_found`` si le message n'existe pas, ``forbidden`` si
                ``actor`` n'a pas le droit d'y toucher, ``message_deleted`` s'il
                a été supprimé.
        """
        current = await self._require_moderable(actor, message_id)
        if not can_edit_body(current):
            raise AppError(ErrorCode.FORBIDDEN, "Un jet de dés ne se modifie pas.", status_code=403)
        message = await self._messages.update_body(message_id, body)
        if message is None:
            raise AppError(ErrorCode.MESSAGE_DELETED, "Ce message a été supprimé.", status_code=409)
        await self._broadcaster.message_changed(message)
        return message

    async def delete(self, actor: Account, message_id: UUID) -> ChatMessage:
        """Supprime un message en laissant sa trace.

        Supprimer un message déjà supprimé ne change rien et n'échoue pas.

        Raises:
            AppError: ``not_found`` ou ``forbidden``, comme pour ``edit``.
        """
        current = await self._require_moderable(actor, message_id)
        message = await self._messages.mark_deleted(message_id, actor.id)
        if message is None:
            return await self._messages.get(message_id) or current
        await self._broadcaster.message_changed(message)
        return message

    async def pins(self, actor: Account) -> tuple[list[ChatMessage], list[ChatMessage]]:
        """Retourne les épingles communes et les épingles personnelles de ``actor``."""
        return await self._messages.list_pinned(actor.id)

    async def pin(self, actor: Account, message_id: UUID, pinned: bool) -> None:
        """Épingle ou désépingle un message.

        Le MJ épingle pour toute la table, et le changement est diffusé ; un
        joueur épingle pour lui seul.

        Raises:
            AppError: ``not_found`` si le message n'existe pas, ``message_deleted``
                s'il a été supprimé.
        """
        message = await self._messages.get(message_id)
        if message is None or not can_read(actor, message):
            raise _not_found()
        if message.is_deleted:
            raise AppError(ErrorCode.MESSAGE_DELETED, "Ce message a été supprimé.", status_code=409)
        if not pins_for_everyone(actor, message):
            await self._messages.set_personal_pin(actor.id, message_id, pinned)
            return
        changed = await self._messages.set_pinned(message_id, pinned)
        if changed is not None:
            await self._broadcaster.message_changed(changed)

    async def _require_moderable(self, actor: Account, message_id: UUID) -> ChatMessage:
        """Retourne le message si ``actor`` peut le modifier ou le supprimer."""
        message = await self._messages.get(message_id)
        if message is None or not can_read(actor, message):
            raise _not_found()
        if not can_moderate(actor, message):
            raise AppError(
                ErrorCode.FORBIDDEN,
                "Tu ne peux agir que sur tes propres messages.",
                status_code=403,
            )
        return message

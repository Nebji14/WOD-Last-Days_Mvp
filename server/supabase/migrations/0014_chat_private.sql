-- 0014_chat_private.sql
-- Messages privés entre deux participants.
--
--   * la rubrique `private` s'ajoute à `table` et `gm` ;
--   * `recipient_id` désigne le destinataire, renseigné pour les seuls messages
--     privés ; l'auteur et lui sont les deux seuls à les lire ;
--   * un message privé ne s'épingle pas pour toute la table.
--
-- Sécurité : RLS déjà activée sur `chat_message`, sans aucune politique. Seul le
-- serveur FastAPI lit et écrit cette table.

alter table public.chat_message
    drop constraint chat_message_channel_check;

alter table public.chat_message
    add column recipient_id uuid references public.account (id) on delete cascade,
    add constraint chat_message_channel_check
        check (channel in ('table', 'gm', 'private')),
    add constraint chat_message_private_recipient
        check ((channel = 'private') = (recipient_id is not null)),
    add constraint chat_message_private_not_pinned
        check (channel <> 'private' or pinned_at is null);

comment on column public.chat_message.recipient_id is
    'Destinataire d''un message privé ; NULL hors de la rubrique private.';

-- Une conversation se lit dans les deux sens : la paire est rangée par ordre.
create index chat_message_private_pair_idx
    on public.chat_message (
        least(author_id, recipient_id),
        greatest(author_id, recipient_id),
        position desc
    )
    where channel = 'private';

create index chat_message_recipient_idx
    on public.chat_message (recipient_id)
    where recipient_id is not null;

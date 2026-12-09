-- 0013_chat_channels_pins.sql
-- Rubriques du chat et messages épinglés.
--
--   * `channel` range chaque message dans une rubrique : la table, ou les
--     messages du MJ à tous les joueurs ;
--   * `pinned_at` marque un message épinglé par le MJ, visible de tous ;
--   * `chat_pin` garde les épingles personnelles d'un joueur, que lui seul voit.
--
-- Sécurité : RLS activée sans aucune politique. Seul le serveur FastAPI lit et
-- écrit ces tables.

alter table public.chat_message
    add column channel text not null default 'table',
    add column pinned_at timestamptz,
    add constraint chat_message_channel_check check (channel in ('table', 'gm')),
    add constraint chat_message_pinned_not_deleted
        check (pinned_at is null or deleted_at is null);

comment on column public.chat_message.channel is
    'Rubrique du message : table (tous écrivent) ou gm (seul le MJ écrit).';
comment on column public.chat_message.pinned_at is
    'Date de l''épingle posée par le MJ pour toute la table ; NULL sinon.';

create index chat_message_channel_position_idx
    on public.chat_message (channel, position desc);

create index chat_message_pinned_idx
    on public.chat_message (pinned_at)
    where pinned_at is not null;

create table public.chat_pin (
    account_id uuid not null references public.account (id) on delete cascade,
    message_id uuid not null references public.chat_message (id) on delete cascade,
    pinned_at  timestamptz not null default now(),

    constraint chat_pin_pkey primary key (account_id, message_id)
);

comment on table public.chat_pin is
    'Épingle personnelle : message gardé en vue par un participant, pour lui seul.';

create index chat_pin_message_idx on public.chat_pin (message_id);

alter table public.chat_pin enable row level security;

revoke all on table public.chat_pin from anon, authenticated;

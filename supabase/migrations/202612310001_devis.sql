begin;
create schema if not exists pc_private;
revoke all on schema pc_private from public, anon, authenticated;
grant usage on schema pc_private to service_role;

create table pc_private.leads (
  lead_id uuid primary key,
  request_key uuid not null unique,
  created_at timestamptz not null default now(),
  quiz jsonb not null check (jsonb_typeof(quiz) = 'object'),
  contact jsonb not null check (contact ? 'tel' and contact->>'tel' ~ '^\+33[1-9][0-9]{8}$'),
  meta jsonb not null check (meta ?& array['clickedAt','version','consentText','consentRgpd'] and meta->'consentRgpd' = 'true'::jsonb),
  score smallint not null check (score between 0 and 11),
  temperature text not null check (temperature in ('froid','tiède','chaud')),
  status text not null default 'nouveau',
  partner_id uuid,
  commission_ht_estimee numeric(12,2),
  possible_duplicate_of uuid references pc_private.leads(lead_id) on delete set null
);
create index leads_recent_phone_idx on pc_private.leads ((contact->>'tel'),created_at desc);

-- Une seule tâche CRM par dossier. Resend pourra notifier l'équipe interne à partir de cette file.
create table pc_private.outbox (
  lead_id uuid primary key references pc_private.leads(lead_id) on delete cascade,
  job text not null default 'crm_internal' check (job = 'crm_internal'),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  completed_at timestamptz,
  alerted_at timestamptz
);
create index outbox_due_idx on pc_private.outbox (next_attempt_at) where completed_at is null;
alter table pc_private.leads enable row level security;
alter table pc_private.outbox enable row level security;
revoke all on table pc_private.leads, pc_private.outbox from public, anon, authenticated;
grant select,insert on pc_private.leads, pc_private.outbox to service_role;

create function public.pc_create_lead(request_key uuid, dossier jsonb)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  previous pc_private.leads%rowtype;
  recent uuid;
  phone text := dossier->'contact'->>'tel';
  new_id uuid := (dossier->>'lead_id')::uuid;
begin
  -- Sérialiser les essais concurrents par clé puis les nouvelles demandes par téléphone.
  perform pg_advisory_xact_lock(86, hashtext(request_key::text));
  select * into previous from pc_private.leads l where l.request_key = $1;
  if found then
    if previous.quiz = dossier->'quiz' and previous.contact = dossier->'contact'
       and (previous.meta - 'clickedAt') = ((dossier->'meta') - 'clickedAt') then
      return 'duplicate';
    end if;
    return 'conflict';
  end if;

  perform pg_advisory_xact_lock(87, hashtext(phone));
  if (select count(*) from pc_private.leads where contact->>'tel' = phone
      and created_at > now() - interval '1 minute') >= 5 then
    return 'rate_limited';
  end if;

  -- Un nouveau clic avec une autre clé peut correspondre à un deuxième bien.
  -- Conserver la demande et signaler le rapprochement possible à l'équipe.
  select lead_id into recent from pc_private.leads
   where contact->>'tel' = phone and created_at > now() - interval '24 hours'
     and quiz = dossier->'quiz' order by created_at desc limit 1;

  insert into pc_private.leads
    (request_key, lead_id, quiz, contact, meta, score, temperature, possible_duplicate_of)
  values
    ($1, new_id, dossier->'quiz', dossier->'contact', dossier->'meta',
     (dossier->>'score')::smallint, dossier->>'temperature', recent);
  insert into pc_private.outbox(lead_id) values (new_id);
  return 'created';
end;
$$;
revoke execute on function public.pc_create_lead(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.pc_create_lead(uuid,jsonb) to service_role;
commit;

-- Simulation locale sans données réelles. Toute la transaction de test est annulée.
begin;
do $$
declare r text;
begin
  foreach r in array array['anon','authenticated'] loop
    if has_schema_privilege(r, 'pc_private', 'USAGE') or
       has_table_privilege(r, 'pc_private.leads', 'SELECT,INSERT,UPDATE,DELETE') or
       has_table_privilege(r, 'pc_private.outbox', 'SELECT,INSERT,UPDATE,DELETE') or
       has_function_privilege(r, 'public.pc_create_lead(uuid,jsonb)', 'EXECUTE') then
       raise exception 'Privilèges excessifs %', r;
    end if;
  end loop;
  if (select count(*) from pg_class where relnamespace='pc_private'::regnamespace and relrowsecurity and relname in ('leads','outbox')) <> 2 then
    raise exception 'RLS incomplet';
  end if;
end;
$$;

set local role service_role;
do $$
declare
  id uuid := gen_random_uuid();
  k uuid := gen_random_uuid();
  d jsonb := jsonb_build_object('lead_id',id,'quiz','{"commune":"Test"}'::jsonb,
    'contact','{"tel":"+33600000000"}'::jsonb,
    'meta','{"consentRgpd":true,"clickedAt":"2026-12-31T12:00:00Z","version":"test","consentText":"test"}'::jsonb,
    'score',3,'temperature','froid');
  inserted uuid;
begin
  if public.pc_create_lead(k,d) <> 'created' then raise exception 'Création'; end if;
  if public.pc_create_lead(k,d) <> 'duplicate' then raise exception 'Reprise'; end if;
  if public.pc_create_lead(k,d || '{"quiz":{"commune":"Test 2"}}'::jsonb) <> 'conflict' then raise exception 'Conflit'; end if;
  if (select count(*) from pc_private.outbox where lead_id=id) <> 1 then raise exception 'Doublon file'; end if;
  for i in 1..4 loop
    inserted := gen_random_uuid();
    if public.pc_create_lead(gen_random_uuid(),d || jsonb_build_object('lead_id',inserted)) <> 'created' then raise exception 'Nouvelle demande'; end if;
    if not exists(select 1 from pc_private.leads where lead_id=inserted and possible_duplicate_of is not null) then raise exception 'Rapprochement'; end if;
  end loop;
  if public.pc_create_lead(gen_random_uuid(),d) <> 'rate_limited' then raise exception 'Limite'; end if;
end;
$$;
reset role;

-- Simuler l'échec du second INSERT pour prouver l'atomicité.
revoke insert on pc_private.outbox from service_role;
set local role service_role;
do $$
declare
  id uuid := gen_random_uuid();
begin
  begin
    perform public.pc_create_lead(gen_random_uuid(),jsonb_build_object('lead_id',id,
      'quiz','{}'::jsonb, 'contact','{"tel":"+33600000001"}'::jsonb,
      'meta','{"consentRgpd":true,"clickedAt":"2026-12-31T12:00:00Z","version":"test","consentText":"test"}'::jsonb,
      'score',0,'temperature','froid'));
    raise exception 'La file aurait dû échouer';
  exception when insufficient_privilege then null;
  end;
  if exists(select 1 from pc_private.leads where lead_id=id) then raise exception 'Dossier orphelin'; end if;
end;
$$;
rollback;

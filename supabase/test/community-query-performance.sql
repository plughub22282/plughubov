\set ON_ERROR_STOP on
\timing on

truncate table public.community_plugins cascade;

insert into auth.users (id, email)
select
  md5('community-query-user-' || value)::uuid,
  'query-user-' || value || '@example.test'
from generate_series(0, 249) as value
on conflict (id) do nothing;

alter table public.community_plugins disable trigger trg_enforce_beat_rules;

insert into public.community_plugins (
  name,
  author,
  version,
  description,
  category,
  size,
  download_url,
  uploader_id,
  kind,
  price,
  price_cents,
  payment_url,
  created_at,
  author_is_premium
)
select
  'Контент ' || value,
  'Автор ' || (value % 250),
  '1.0.0',
  'Синтетическая строка для проверки плана запроса.',
  'Other',
  '1 MB',
  'https://example.test/content/' || value,
  md5('community-query-user-' || (value % 250))::uuid,
  case
    when value % 100 < 30 then 'plugin'
    when value % 100 < 45 then 'loop'
    when value % 100 < 58 then 'beat'
    when value % 100 < 70 then 'preset'
    when value % 100 < 81 then 'drumkit'
    when value % 100 < 91 then 'flp'
    else 'template'
  end,
  case when value % 100 between 45 and 57 then '5$' end,
  case when value % 100 between 45 and 57 then 500 end,
  case when value % 100 between 45 and 57 then 'https://t.me/query_author' end,
  now() - ((value % 10000) * interval '1 second'),
  value % 7 = 0
from generate_series(1, 50000) as value;

alter table public.community_plugins enable trigger trg_enforce_beat_rules;

drop index if exists public.community_plugins_feed_page_idx;
drop index if exists public.community_plugins_uploader_kind_created_idx;
analyze public.community_plugins;

\echo 'ДО: лента одного типа, сортировка курсора'
explain (analyze, buffers)
select id, name, created_at
from public.community_plugins
where kind = 'loop'
order by created_at desc, id desc
limit 51;

\echo 'ДО: месячный лимит битов одного автора'
explain (analyze, buffers)
select count(*)
from public.community_plugins
where uploader_id = md5('community-query-user-50')::uuid
  and kind = 'beat'
  and created_at >= date_trunc('month', now());

\echo 'ДО: строки автора для RLS удаления'
explain (analyze, buffers)
select id
from public.community_plugins
where uploader_id = md5('community-query-user-50')::uuid
limit 51;

create index community_plugins_feed_page_idx
  on public.community_plugins (kind, created_at desc, id desc);
create index community_plugins_uploader_kind_created_idx
  on public.community_plugins (uploader_id, kind, created_at desc);
analyze public.community_plugins;

\echo 'ПОСЛЕ: лента одного типа, сортировка курсора'
explain (analyze, buffers)
select id, name, created_at
from public.community_plugins
where kind = 'loop'
order by created_at desc, id desc
limit 51;

\echo 'ПОСЛЕ: месячный лимит битов одного автора'
explain (analyze, buffers)
select count(*)
from public.community_plugins
where uploader_id = md5('community-query-user-50')::uuid
  and kind = 'beat'
  and created_at >= date_trunc('month', now());

\echo 'ПОСЛЕ: строки автора для RLS удаления'
explain (analyze, buffers)
select id
from public.community_plugins
where uploader_id = md5('community-query-user-50')::uuid
limit 51;

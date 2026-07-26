# Проверка `community_plugins_kind_idx`

Дата замера: 2026-07-27. PostgreSQL 17 (PGlite), 50 000 синтетических строк с распределением
`kind` из `community-query-performance.sql`.

## Планы и время

| Сценарий | С `community_plugins_kind_idx` | Без него |
|---|---:|---:|
| Лента `kind='loop'`, 51 строка | `Index Scan community_plugins_feed_page_idx`, медиана 0,073 мс | `Index Scan community_plugins_feed_page_idx`, медиана 0,090 мс |
| `count(*) where kind='loop'` | `Index Only Scan community_plugins_kind_idx`, медиана 3,524 мс | `Index Only Scan community_plugins_beat_feed_idx`, медиана 3,830 мс |
| Вставка 5 000 строк, медиана 10 прогонов | 108,621 мс | 98,826 мс |
| Размер kind-only индекса | 393 216 байт | 0 |

Разница времени ленты находится ниже десятой миллисекунды, план в обоих случаях использует
`community_plugins_feed_page_idx`. В коде приложения нет отдельного `count(*)` только по `kind`;
месячный лимит использует `(uploader_id, kind, created_at)`.

На синтетике удаление убрало 393 216 байт и снизило медиану стоимости вставки на 9,0%.
Forward-миграция удаляет индекс идемпотентно.

## Что проверить на production перед применением

```sql
select
  indexrelname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch,
  pg_size_pretty(pg_relation_size(indexrelid)) as size
from pg_stat_user_indexes
where schemaname = 'public'
  and indexrelname in (
    'community_plugins_kind_idx',
    'community_plugins_feed_page_idx',
    'community_plugins_beat_feed_idx'
  )
order by indexrelname;
```

Снимать значения после репрезентативного периода работы, а не сразу после рестарта статистики.
Если `community_plugins_kind_idx.idx_scan` показывает отдельную production-нагрузку, которой нет
в коде репозитория, отложить применение forward-миграции и сначала найти этот запрос.

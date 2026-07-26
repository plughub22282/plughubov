# Отметка baseline на production без выполнения SQL

Версия baseline: `20260727000000`.

Эта процедура меняет только историю миграций Supabase. Файл
`migrations/20260727000000_baseline.sql` на production не выполняется.

## Предварительные условия

1. Создать и проверить резервную копию production-базы.
2. Установить `psql` и Supabase CLI, затем связать локальный репозиторий с нужным проектом:

   ```powershell
   supabase link --project-ref <project-ref>
   ```

3. На отдельной чистой локальной базе применить `supabase/test/bootstrap.sql`, затем все файлы
   из `supabase/migrations/` по имени. Автоматизированная проверка того же сценария:

   ```powershell
   ./supabase/test/migration-smoke.ps1
   ```

4. Получить две строки подключения: к production и к подготовленной локальной baseline-базе.
   Не сохранять пароль production в репозитории.

## Read-only сверка

Выполнить:

```powershell
$plughubProductionDb = '<production connection string>'
$plughubBaselineDb = '<baseline connection string>'
./supabase/test/compare-baseline.ps1 `
  -ProductionConnection $plughubProductionDb `
  -BaselineConnection $plughubBaselineDb
```

Скрипт открывает транзакции `READ ONLY` и сравнивает `pg_tables`, `pg_indexes`, `pg_proc` и
`pg_policies`. Он выводит отсутствующие и дополнительные объекты и ничего не применяет.

Если есть хотя бы одно расхождение, остановиться. Сначала оформить отдельную
forward/reconcile-миграцию, проверить её на копии данных и повторить сверку.

## Отметка baseline

Только после резервной копии и отчёта без расхождений:

```powershell
supabase migration list --linked
supabase db push --dry-run --linked
supabase migration repair 20260727000000 --status applied --linked
supabase migration list --linked
supabase db push --dry-run --linked
```

Ожидаемый результат:

- после `migration repair` версия `20260727000000` видна и локально, и удалённо;
- повторный `db push --dry-run` не предлагает выполнить baseline;
- production-таблицы, функции, политики и данные не меняются.

Не запускать `supabase db push` до отметки baseline: CLI сочтёт большой baseline-файл
неприменённым. Не выполнять baseline вручную в SQL Editor.

Если версия была отмечена ошибочно до выполнения сверки, удалить только запись истории:

```powershell
supabase migration repair 20260727000000 --status reverted --linked
```

После этого исправить расхождения и повторить процедуру с начала. Эта команда также не является
откатом структуры базы: она меняет только статус версии в истории миграций.

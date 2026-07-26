[CmdletBinding()]
param(
  [Parameter(Mandatory)]
  [string]$ProductionConnection,

  [Parameter(Mandatory)]
  [string]$BaselineConnection
)

$ErrorActionPreference = 'Stop'

$catalogQueries = [ordered]@{
  'Таблицы' = @'
select jsonb_build_object(
  'schema', schemaname,
  'name', tablename,
  'rls', rowsecurity
)::text
from pg_tables
where schemaname = 'public'
order by schemaname, tablename;
'@
  'Индексы' = @'
select jsonb_build_object(
  'schema', schemaname,
  'table', tablename,
  'name', indexname,
  'definition', indexdef
)::text
from pg_indexes
where schemaname = 'public'
order by schemaname, tablename, indexname;
'@
  'Функции' = @'
select jsonb_build_object(
  'schema', namespace.nspname,
  'name', procedure.proname,
  'arguments', pg_get_function_identity_arguments(procedure.oid),
  'security_definer', procedure.prosecdef,
  'configuration', coalesce(procedure.proconfig, array[]::text[]),
  'definition_hash', md5(pg_get_functiondef(procedure.oid))
)::text
from pg_proc as procedure
join pg_namespace as namespace on namespace.oid = procedure.pronamespace
where namespace.nspname = 'public'
order by namespace.nspname, procedure.proname, pg_get_function_identity_arguments(procedure.oid);
'@
  'Политики' = @'
select jsonb_build_object(
  'schema', schemaname,
  'table', tablename,
  'name', policyname,
  'permissive', permissive,
  'roles', roles,
  'command', cmd,
  'using', coalesce(qual, ''),
  'check', coalesce(with_check, '')
)::text
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;
'@
}

function Invoke-ReadOnlyCatalogQuery {
  param(
    [string]$Connection,
    [string]$Query
  )

  $sql = "begin transaction read only;`n$Query`nrollback;"
  $output = & psql `
    $Connection `
    '--set=ON_ERROR_STOP=1' `
    '--no-align' `
    '--tuples-only' `
    '--quiet' `
    '--command' $sql 2>&1
  if ($LASTEXITCODE -ne 0) {
    throw "Read-only запрос к системным каталогам завершился с кодом $LASTEXITCODE.`n$output"
  }
  return @($output | Where-Object {
    $_ -and $_ -notin @('BEGIN', 'ROLLBACK')
  } | ForEach-Object { [string]$_ })
}

$hasDifferences = $false
Write-Output 'Сверка production с baseline (только чтение)'

foreach ($catalog in $catalogQueries.GetEnumerator()) {
  $baselineRows = Invoke-ReadOnlyCatalogQuery $BaselineConnection $catalog.Value
  $productionRows = Invoke-ReadOnlyCatalogQuery $ProductionConnection $catalog.Value
  $difference = Compare-Object $baselineRows $productionRows

  Write-Output ''
  Write-Output "[$($catalog.Key)] baseline=$($baselineRows.Count), production=$($productionRows.Count)"
  if (-not $difference) {
    Write-Output 'Расхождений нет.'
    continue
  }

  $hasDifferences = $true
  foreach ($row in $difference) {
    $direction = if ($row.SideIndicator -eq '=>') {
      'Только в production'
    } else {
      'Отсутствует в production'
    }
    Write-Output "$direction`: $($row.InputObject)"
  }
}

if ($hasDifferences) {
  throw 'Обнаружены расхождения между production и baseline. Автоматические изменения не выполнялись.'
}

Write-Output ''
Write-Output 'Production соответствует baseline по проверенным системным каталогам.'

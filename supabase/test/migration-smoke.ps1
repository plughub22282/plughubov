[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$migrationsPath = Join-Path $repoRoot 'supabase\migrations'
$containerName = "plughub-migrations-$([guid]::NewGuid().ToString('N'))"
$password = 'plughub-migrations-smoke'
$containerStarted = $false

function Invoke-Docker {
  param([string[]]$DockerArguments)

  & docker @DockerArguments
  if ($LASTEXITCODE -ne 0) {
    throw "Команда docker завершилась с кодом $LASTEXITCODE."
  }
}

try {
  $migrations = @(Get-ChildItem -LiteralPath $migrationsPath -Filter '*.sql' |
    Sort-Object Name)
  if ($migrations.Count -eq 0) {
    throw 'В supabase/migrations нет SQL-миграций.'
  }

  & docker version --format '{{.Server.Version}}' | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw 'Docker Engine недоступен: невозможно проверить миграции.'
  }

  Invoke-Docker @(
    'run',
    '--detach',
    '--name', $containerName,
    '--env', "POSTGRES_PASSWORD=$password",
    '--mount', "type=bind,source=$repoRoot,target=/workspace,readonly",
    'postgres:17-alpine'
  )
  $containerStarted = $true

  $ready = $false
  for ($attempt = 0; $attempt -lt 30; $attempt += 1) {
    & docker exec $containerName pg_isready -U postgres | Out-Null
    if ($LASTEXITCODE -eq 0) {
      $ready = $true
      break
    }
    Start-Sleep -Seconds 1
  }
  if (-not $ready) {
    throw 'PostgreSQL не запустился за 30 секунд.'
  }

  Invoke-Docker @(
    'exec', $containerName,
    'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1',
    '-f', '/workspace/supabase/test/bootstrap.sql'
  )
  foreach ($migration in $migrations) {
    Invoke-Docker @(
      'exec', $containerName,
      'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1',
      '-f', "/workspace/supabase/migrations/$($migration.Name)"
    )
  }

  Write-Output "Миграции успешно применены с нуля: $($migrations.Count)."
} finally {
  if ($containerStarted) {
    & docker rm --force $containerName | Out-Null
  }
}

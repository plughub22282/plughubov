[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$containerName = "plughub-schema-$([guid]::NewGuid().ToString('N'))"
$password = 'plughub-schema-smoke'
$containerStarted = $false

function Invoke-Docker {
  param([string[]]$DockerArguments)

  & docker @DockerArguments
  if ($LASTEXITCODE -ne 0) {
    throw "Команда docker завершилась с кодом $LASTEXITCODE."
  }
}

try {
  & docker version --format '{{.Server.Version}}' | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw 'Docker Engine недоступен: невозможно проверить применение schema.sql.'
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

  Invoke-Docker @('exec', $containerName, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-f', '/workspace/supabase/test/bootstrap.sql')
  Invoke-Docker @('exec', $containerName, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-f', '/workspace/supabase/schema.sql')
  Invoke-Docker @('exec', $containerName, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-f', '/workspace/supabase/schema.sql')

  Write-Output 'schema.sql успешно применена на чистой базе и повторно.'
} finally {
  if ($containerStarted) {
    & docker rm --force $containerName | Out-Null
  }
}

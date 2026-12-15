[CmdletBinding()]
param(
    [switch]$Full,
    [switch]$Logs
)

$ErrorActionPreference = 'Stop'

$ServerHost = '130.61.23.166'
$ServerUser = 'ubuntu'
$RemoteDir = '/opt/postla'
$KeyPath = Join-Path $env:USERPROFILE '.ssh\postla_oci'
$ArchivePath = Join-Path $env:TEMP 'postla-deploy.tar.gz'

if (-not (Test-Path -LiteralPath $KeyPath)) {
    throw "SSH key not found at: $KeyPath"
}

foreach ($cmdName in @('tar.exe', 'ssh.exe', 'scp.exe')) {
    if (-not (Get-Command $cmdName -ErrorAction SilentlyContinue)) {
        throw "Required command not found in PATH: $cmdName"
    }
}

$SshTarget = "${ServerUser}@${ServerHost}"
$SshArgs = @('-i', $KeyPath, '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=20')

if ($Logs) {
    Write-Host "Streaming Postla container logs from $ServerHost..." -ForegroundColor Cyan
    & ssh.exe @SshArgs $SshTarget "cd $RemoteDir && docker compose --env-file .env.prod -f docker-compose.prod.yaml logs -f --tail=150 postiz"
    exit $LASTEXITCODE
}

if (Test-Path -LiteralPath $ArchivePath) {
    Remove-Item -LiteralPath $ArchivePath -Force
}

try {
    Write-Host "[1/4] Packaging source archive from $PSScriptRoot..." -ForegroundColor Cyan
    $Excludes = @(
        '--exclude=.git',
        '--exclude=node_modules',
        '--exclude=.next',
        '--exclude=apps/frontend/.next',
        '--exclude=dist',
        '--exclude=tmp',
        '--exclude=.nx',
        '--exclude=.env',
        '--exclude=.env.*',
        '--exclude=*.log',
        '--exclude=*.tsbuildinfo',
        '--exclude=.vscode',
        '--exclude=.idea',
        '--exclude=marketing',
        '--exclude=mobile',
        '--exclude=brag-output'
    )

    & tar.exe -czf $ArchivePath @Excludes -C $PSScriptRoot .
    if ($LASTEXITCODE -ne 0) {
        throw "tar.exe failed with exit code $LASTEXITCODE"
    }

    $ArchiveSizeMB = [math]::Round((Get-Item -LiteralPath $ArchivePath).Length / 1MB, 2)
    Write-Host "      Archive created ($ArchiveSizeMB MB)." -ForegroundColor DarkGray

    Write-Host "[2/4] Uploading archive to ${SshTarget}:/tmp/postla-deploy.tar.gz..." -ForegroundColor Cyan
    & scp.exe -i $KeyPath -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20 $ArchivePath "${SshTarget}:/tmp/postla-deploy.tar.gz"
    if ($LASTEXITCODE -ne 0) {
        throw "scp.exe failed with exit code $LASTEXITCODE"
    }

    $ComposeCmd = if ($Full) {
        "docker compose --env-file .env.prod -f docker-compose.prod.yaml up -d --build"
    } else {
        "docker compose --env-file .env.prod -f docker-compose.prod.yaml up -d --build --no-deps postiz"
    }

    $ModeLabel = if ($Full) { "full stack rebuild" } else { "app container rebuild (--no-deps postiz)" }
    Write-Host "[3/4] Extracting & building on server ($ModeLabel)..." -ForegroundColor Cyan

    $RemoteLines = @(
        "set -e",
        "mkdir -p $RemoteDir",
        "if [ ! -f $RemoteDir/.env.prod ]; then echo 'ERROR: $RemoteDir/.env.prod is missing!' >&2; exit 1; fi",
        "tar -xzf /tmp/postla-deploy.tar.gz -C $RemoteDir",
        "rm -f /tmp/postla-deploy.tar.gz",
        "cd $RemoteDir",
        $ComposeCmd,
        "docker image prune -f >/dev/null 2>&1 || true",
        "echo '--- Running services ---'",
        "docker compose --env-file .env.prod -f docker-compose.prod.yaml ps"
    )
    $RemoteScript = ($RemoteLines -join "`n")

    & ssh.exe @SshArgs $SshTarget $RemoteScript
    if ($LASTEXITCODE -ne 0) {
        throw "Remote deployment failed with exit code $LASTEXITCODE"
    }

    Write-Host "[4/4] Deployment completed!" -ForegroundColor Green
    Write-Host "      Live URL : https://usepostla.com" -ForegroundColor Green
    Write-Host "      Logs Cmd : .\deploy.ps1 -Logs" -ForegroundColor DarkGray
}
finally {
    if (Test-Path -LiteralPath $ArchivePath) {
        Remove-Item -LiteralPath $ArchivePath -Force -ErrorAction SilentlyContinue
    }
}

param(
    [string]$Python = $env:PYTHON,
    [string]$EvidenceDirectory
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
if (-not $Python) { $Python = Join-Path $root '.venv/Scripts/python.exe' }
if (-not (Test-Path -LiteralPath $Python -PathType Leaf)) { throw 'Pass -Python with the Python 3.12 executable containing backend requirements.' }
& $Python -c "import sys; assert sys.version_info[:2] == (3, 12), 'Python 3.12 is required'; import pytest, pip_audit, fastapi, sqlalchemy, uvicorn"
if ($LASTEXITCODE -ne 0) {
    throw 'Acceptance environment is not ready. Install Python 3.12, create .backups/acceptance-venv with it, and install backend/requirements-testing.txt before running this script.'
}
if (-not $EvidenceDirectory) {
    $EvidenceDirectory = Join-Path $root ('artifacts/acceptance-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff'))
}
$evidence = [IO.Path]::GetFullPath($EvidenceDirectory)
New-Item -ItemType Directory -Path $evidence -Force | Out-Null
$results = [Collections.Generic.List[object]]::new()

function Invoke-Check {
    param([string]$Name, [string]$Directory, [string]$Executable, [string[]]$Arguments)
    $started = [DateTime]::UtcNow
    Push-Location $Directory
    try {
        Get-Command $Executable -ErrorAction Stop | Out-Null
        # Windows PowerShell wraps native stderr in ErrorRecord objects; warnings
        # must be logged without aborting an otherwise successful test process.
        $ErrorActionPreference = 'Continue'
        & $Executable @Arguments 2>&1 | Tee-Object -FilePath (Join-Path $evidence "$Name.log") | Out-Host
        $code = $LASTEXITCODE
    } catch {
        $_ | Out-String | Tee-Object -FilePath (Join-Path $evidence "$Name.log") | Out-Host
        $code = 1
    } finally { Pop-Location }
    $results.Add([pscustomobject]@{check=$Name; exit_code=$code; passed=($code -eq 0); started_utc=$started.ToString('o'); duration_seconds=([DateTime]::UtcNow-$started).TotalSeconds})
    $results | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $evidence 'results.json') -Encoding UTF8
}

$previousPython = $env:PYTHON
$previousReport = $env:PLAYWRIGHT_JUNIT_OUTPUT_FILE
try {
    $env:PYTHON = $Python
    $env:PLAYWRIGHT_JUNIT_OUTPUT_FILE = Join-Path $evidence 'browser.xml'
    Invoke-Check 'backend' "$root/backend" $Python @('-m','pytest','-q','-p','no:cacheprovider',"--junitxml=$evidence/backend.xml")
    Invoke-Check 'backend-audit' $root $Python @('-m','pip_audit','--format','json','--output',"$evidence/backend-audit.json")
    Invoke-Check 'backup-tests' $root $Python @('-m','unittest','discover','-s','scripts/tests','-v')
    Invoke-Check 'local-performance-restore' $root $Python @('scripts/phase23-local-performance.py','--output',"$evidence/local-performance.json")
    Invoke-Check 'web-audit' "$root/web" 'npm.cmd' @('audit','--audit-level=moderate')
    Invoke-Check 'web-unit' "$root/web" 'npm.cmd' @('test')
    Invoke-Check 'web-build' "$root/web" 'npm.cmd' @('run','build')
    Invoke-Check 'browser' "$root/web" 'npm.cmd' @('run','test:e2e','--','--reporter=list,junit')
    Invoke-Check 'mobile-audit' "$root/mobile" 'npm.cmd' @('audit','--audit-level=moderate')
    Invoke-Check 'mobile-unit' "$root/mobile" 'npm.cmd' @('test')
    Invoke-Check 'android-export' "$root/mobile" 'npm.cmd' @('exec','--no','--','expo','export','--platform','android','--output-dir',"$evidence/android-export")
    Invoke-Check 'ios-export' "$root/mobile" 'npm.cmd' @('exec','--no','--','expo','export','--platform','ios','--output-dir',"$evidence/ios-export")
    Invoke-Check 'native-audit' "$root/native-app" 'npm.cmd' @('audit','--audit-level=moderate')
} finally {
    $env:PYTHON = $previousPython
    $env:PLAYWRIGHT_JUNIT_OUTPUT_FILE = $previousReport
}
$results | Format-Table check,passed,exit_code,duration_seconds
Write-Host "Evidence: $evidence"
Write-Host 'External provider/device/UAT and production PostgreSQL gates require separate evidence.'
if ($results | Where-Object { -not $_.passed }) { exit 1 }

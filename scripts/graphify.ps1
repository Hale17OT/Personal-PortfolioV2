# Run the pinned Graphify environment from any working directory.
$ErrorActionPreference = 'Stop'
$graphifyRoot = Split-Path -Parent $PSScriptRoot
$graphifyPython = Join-Path $graphifyRoot '.tools/graphify/Scripts/python.exe'
if (-not (Test-Path -LiteralPath $graphifyPython -PathType Leaf)) {
    throw 'Graphify is not installed. Run .\scripts\setup-graphify.ps1 first.'
}
Push-Location -LiteralPath $graphifyRoot
$graphifyPreviousBackend = [Environment]::GetEnvironmentVariable('GRAPHIFY_BACKEND', 'Process')
try {
    [Environment]::SetEnvironmentVariable('GRAPHIFY_BACKEND', 'none', 'Process')
    $ErrorActionPreference = 'Continue'
    & $graphifyPython -X utf8 -m graphify @args
    $graphifyExitCode = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
} finally {
    [Environment]::SetEnvironmentVariable('GRAPHIFY_BACKEND', $graphifyPreviousBackend, 'Process')
    Pop-Location
}
exit $graphifyExitCode

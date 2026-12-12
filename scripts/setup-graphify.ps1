# Bootstrap the pinned Graphify development tool without changing app dependencies.
$ErrorActionPreference = 'Stop'
$graphifyRoot = Split-Path -Parent $PSScriptRoot
$graphifyEnv = Join-Path $graphifyRoot '.tools/graphify'
$graphifyPython = Join-Path $graphifyEnv 'Scripts/python.exe'
$graphifyLock = Join-Path $graphifyRoot 'tools/graphify/requirements.lock'

function Invoke-GraphifySetupTool {
    param([string]$ToolPath, [string[]]$ToolArguments)
    $ErrorActionPreference = 'Continue'
    & $ToolPath @ToolArguments
    if ($LASTEXITCODE -ne 0) {
        throw "Graphify setup command failed with exit code $LASTEXITCODE."
    }
}

$graphifyUv = Get-Command uv -ErrorAction SilentlyContinue
if ($graphifyUv) {
    $graphifyUvCommand = $graphifyUv.Source
    $graphifyUvPrefix = @()
} else {
    $graphifyUvCommand = (Get-Command python -ErrorAction Stop).Source
    $graphifyUvPrefix = @('-m', 'uv')
    & $graphifyUvCommand @graphifyUvPrefix --version
    if ($LASTEXITCODE -ne 0) {
        throw 'Install uv first: python -m pip install --user uv==0.13.9'
    }
}
if (-not (Test-Path -LiteralPath $graphifyPython -PathType Leaf)) {
    Invoke-GraphifySetupTool $graphifyUvCommand ($graphifyUvPrefix + @('venv', '--python', '3.12', $graphifyEnv))
}
Invoke-GraphifySetupTool $graphifyUvCommand ($graphifyUvPrefix + @('pip', 'sync', '--python', $graphifyPython, '--require-hashes', $graphifyLock))

Push-Location -LiteralPath $graphifyRoot
try {
    Invoke-GraphifySetupTool $graphifyPython @('-X', 'utf8', '-m', 'graphify', 'install', '--project', '--platform', 'codex')

    $graphifyAgentsPath = Join-Path $graphifyRoot 'AGENTS.md'
    $graphifyAgents = [System.IO.File]::ReadAllText($graphifyAgentsPath)
    $graphifyMarker = $graphifyAgents.IndexOf('## graphify')
    if ($graphifyMarker -lt 0) { throw 'Graphify instruction section is missing.' }
    $graphifyBefore = $graphifyAgents.Substring(0, $graphifyMarker)
    $graphifySection = $graphifyAgents.Substring($graphifyMarker)
    $graphifySection = $graphifySection.Replace('`graphify ', '`.\scripts\graphify.ps1 ')
    $graphifyWindowsNote = 'Windows: run these commands from the repository root. The wrapper selects .tools/graphify/Scripts/python.exe (Python 3.12). Use that interpreter for Python examples in .codex/skills/graphify/SKILL.md (and .agents/skills/graphify/SKILL.md); do not use the system Python 3.10. The default graph is code-only; graph relationships are navigation evidence, not proof of runtime behaviour. Because `--code-only` skips Markdown documents, `.\scripts\graphify.ps1 section "<heading>"` will exit nonzero for unindexed `.md` files — read the target Markdown file directly in that case.'
    if (-not $graphifySection.Contains($graphifyWindowsNote)) {
        $graphifySection = $graphifySection.Replace("## graphify`n", "## graphify`n`n$graphifyWindowsNote`n")
        if (-not $graphifySection.Contains($graphifyWindowsNote)) {
            $graphifySection = $graphifySection.Replace("## graphify`r`n", "## graphify`r`n`r`n$graphifyWindowsNote`r`n")
        }
    }
    $graphifyUtf8 = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($graphifyAgentsPath, $graphifyBefore + $graphifySection, $graphifyUtf8)

    $graphifyHooksPath = Join-Path $graphifyRoot '.codex/hooks.json'
    if (Test-Path -LiteralPath $graphifyHooksPath) {
        $graphifyHooks = Get-Content -Raw -LiteralPath $graphifyHooksPath | ConvertFrom-Json
        foreach ($graphifyEvent in $graphifyHooks.hooks.PreToolUse) {
            foreach ($graphifyHook in $graphifyEvent.hooks) {
                if ($graphifyHook.command -eq 'graphify hook-check') {
                    $graphifyHook.command = '"' + (Join-Path $graphifyEnv 'Scripts/graphify.exe') + '" hook-check'
                }
            }
        }
        [System.IO.File]::WriteAllText($graphifyHooksPath, ($graphifyHooks | ConvertTo-Json -Depth 20) + "`n", $graphifyUtf8)
    }
} finally {
    Pop-Location
}
Write-Output 'Graphify is installed. Build with: .\scripts\graphify.ps1 extract . --code-only'

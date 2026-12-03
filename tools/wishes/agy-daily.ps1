# Daily Petition Bee run, done by Antigravity CLI (agy) headlessly (Windows task "Cryptslop Wishes (Antigravity)").
# Builds every open wish that passes moderation, tests, changelogs, resolves, and autopushes (Wavedash + cryptslop.com + GitHub).
$ErrorActionPreference = 'Continue'
$root = 'C:\Users\npart\crypthop'
$logDir = Join-Path $root 'wishes\logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir ("agy-" + (Get-Date -Format 'yyyy-MM-dd') + ".log")
Set-Location $root

$agy = Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe'
if (-not (Test-Path $agy)) { $agy = 'agy' }

# Keep the prompt single-line with no double quotes (Windows PowerShell 5.1 argument quoting quirk); full instructions live in agy-prompt.md.
$prompt = 'Read C:\Users\npart\crypthop\tools\wishes\agy-prompt.md and execute the full daily Cryptslop wishes run autonomously from start to finish. Never ask questions or stop to confirm.'

"=== $(Get-Date -Format s) start ===" | Out-File -Append -Encoding utf8 $log
& $agy --dangerously-skip-permissions --mode auto --output-format text -p $prompt *>> $log
$code = $LASTEXITCODE
"=== $(Get-Date -Format s) exit $code ===" | Out-File -Append -Encoding utf8 $log
exit $code

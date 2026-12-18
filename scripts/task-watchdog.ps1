[CmdletBinding()]
param(
  [ValidateSet('install', 'status', 'run', 'disable', 'enable', 'uninstall')]
  [string]$Action = 'status',
  [int]$IntervalMinutes = 15
)
$ErrorActionPreference = 'Stop'
$taskName = 'Kit3-Task-Watchdog-15m'
$projectRoot = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node.exe).Source
$script = Join-Path $PSScriptRoot 'task-watchdog.mjs'
$wrapper = Join-Path $projectRoot '.impeccable\watchdog\run.cmd'
$runDirectory = Join-Path $projectRoot '.impeccable\watchdog\runs'

switch ($Action) {
  'install' {
    if ($IntervalMinutes -ne 15) { throw 'This watchdog is approved for a 15-minute interval.' }
    if (-not (Test-Path $script)) { throw "Missing $script" }
    New-Item -ItemType Directory -Force (Split-Path -Parent $wrapper) | Out-Null
    New-Item -ItemType Directory -Force $runDirectory | Out-Null
    # Read-only Node inspector. No taskkill/retry/deploy.
    "@echo off`r`n`"$node`" `"$script`" >> `"$projectRoot\.impeccable\watchdog\scheduler.log`" 2>&1" | Set-Content -Path $wrapper -Encoding ascii
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 15)
    $taskAction = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$wrapper`"" -WorkingDirectory $projectRoot
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 2)
    $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName $taskName -Action $taskAction -Trigger $trigger -Settings $settings -Principal $principal -Description 'Read-only Kit3 task progress watchdog; 15 minutes; never kills processes.' -Force | Out-Null
    Write-Output "Registered $taskName every 15 minutes for the interactive user; no password stored."
  }
  'status' {
    $task = Get-ScheduledTask -TaskName $taskName
    $info = Get-ScheduledTaskInfo -TaskName $taskName
    [pscustomobject]@{ TaskName = $task.TaskName; State = $task.State; LastRunTime = $info.LastRunTime; LastTaskResult = $info.LastTaskResult; NextRunTime = $info.NextRunTime; Log = (Join-Path $projectRoot '.impeccable\watchdog\scheduler.log') } | Format-List
  }
  'run' { & $node $script; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
  'disable' { Disable-ScheduledTask -TaskName $taskName | Out-Null; Write-Output "Disabled $taskName; script and logs retained." }
  'enable' { Enable-ScheduledTask -TaskName $taskName | Out-Null; Write-Output "Enabled $taskName." }
  'uninstall' { Unregister-ScheduledTask -TaskName $taskName -Confirm:$false; Write-Output "Removed schedule $taskName; script and logs retained." }
}

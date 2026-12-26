param([switch]$Quitar)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$tareas = @{ 'AlpacaPaper-Operar' = @('12:00', 'operar'); 'AlpacaPaper-Cierre' = @('18:15', 'cierre') }
foreach ($nombre in $tareas.Keys) {
  if (Get-ScheduledTask -TaskName $nombre -ErrorAction SilentlyContinue) { Unregister-ScheduledTask -TaskName $nombre -Confirm:$false }
  if ($Quitar) { Write-Host "Quitada: $nombre"; continue }
  $hora, $modo = $tareas[$nombre]
  $accion = New-ScheduledTaskAction -Execute (Get-Command node).Source -Argument "scripts/auto.ts $modo" -WorkingDirectory $root
  $cuando = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday,Tuesday,Wednesday,Thursday,Friday -At $hora
  $opciones = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 3)
  Register-ScheduledTask -TaskName $nombre -Action $accion -Trigger $cuando -Settings $opciones | Out-Null
  Write-Host "Programada: $nombre, lunes a viernes $hora"
}

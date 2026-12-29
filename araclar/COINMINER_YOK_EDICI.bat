@echo off
setlocal
title COINMINER YOK EDICI
set "MTV_BAT=%~f0"
fltmc >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath $env:MTV_BAT -Verb RunAs"
  exit /b
)
set "MTV_DIR=%ProgramFiles%\MetropolTemizlik"
if not exist "%MTV_DIR%" mkdir "%MTV_DIR%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:MTV_BAT,[Text.Encoding]::UTF8); $m='#===PS'+'BASLA==='; $i=$t.IndexOf($m); [IO.File]::WriteAllText((Join-Path $env:MTV_DIR 'temizlik.ps1'),$t.Substring($i),(New-Object Text.UTF8Encoding($true)))"
if errorlevel 1 (
  echo Kurulum basarisiz oldu.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%MTV_DIR%\temizlik.ps1" -Asama 1
exit /b

#===PSBASLA===
# CoinMiner Yok Edici - sürüm 1.3 (29.12.2026)
# Hedef: "USB Drive" kısayolu + sysvolume klasörü + System32\u######.dll virüsü
param([int]$Asama = 1)

$Klasor   = Join-Path $env:ProgramFiles 'MetropolTemizlik'
$Rapor    = Join-Path $Klasor 'rapor.txt'
$Gorev    = 'MetropolVirusTemizlikDevam'
$System32 = Join-Path $env:SystemRoot 'System32'
$Baslik   = 'COINMINER YOK EDİCİ'

function Yaz([string]$Metin, [string]$Renk = 'Gray') {
  Write-Host $Metin -ForegroundColor $Renk
  Add-Content -LiteralPath $Rapor -Value ("{0:dd.MM.yyyy HH:mm:ss}  {1}" -f (Get-Date), $Metin) -Encoding UTF8
}

function Mesaj([string]$Metin, [string]$Simge = 'Information', [string]$Dugme = 'OK') {
  Add-Type -AssemblyName System.Windows.Forms
  $ust = New-Object System.Windows.Forms.Form
  $ust.TopMost = $true
  $cevap = [System.Windows.Forms.MessageBox]::Show($ust, $Metin, $Baslik, $Dugme, $Simge)
  $ust.Dispose()
  return "$cevap"
}

# --- Tespit ---------------------------------------------------------------
function Test-KotuIstisna([string]$Yol) {
  return ($Yol -match '^[A-Za-z]:\\?$') -or
         ($Yol -match '\\sysvolume(\\|$)') -or
         ($Yol -match '^[A-Za-z]:\\Windows\s+(\\|$)') -or
         ($Yol -match '^[A-Za-z]:\\Windows(\\System32(\\(wsvcz|winsvcf))?)?\\?$')
}

function Get-KotuIstisna {
  @((Get-MpPreference -ErrorAction Stop).ExclusionPath | Where-Object { $_ -and (Test-KotuIstisna $_) })
}

function Get-VirusDosyasi {
  @(Get-ChildItem -LiteralPath $System32 -Force -ErrorAction SilentlyContinue | Where-Object {
    if ($_.PSIsContainer) { $_.Name -in 'wsvcz','winsvcf' }
    else { ($_.Name -match '^[ux]\d{6}\.(dll|dat)$') -or ($_.Name -in 'svcinsty64.exe','svctrl64.exe','console_zero.exe') } })
}

function Get-VirusServisi {
  @(Get-ChildItem 'HKLM:\SYSTEM\CurrentControlSet\Services' -ErrorAction SilentlyContinue | ForEach-Object {
    $d = (Get-ItemProperty -LiteralPath "$($_.PSPath)\Parameters" -ErrorAction SilentlyContinue).ServiceDll
    if ($d -match '\\System32\\[ux]\d{6}\.(dll|dat)$') { $_.PSChildName }
  })
}

function Test-SahteWindowsKlasoru {
  $kok = $env:SystemDrive + '\'
  return [bool]([IO.Directory]::GetDirectories($kok) | Where-Object { $_ -match '\\Windows\s+$' })
}

function Test-VirusKisayolu([string]$Yol) {
  try {
    $b = [IO.File]::ReadAllBytes($Yol)
    $a = [Text.Encoding]::ASCII.GetString($b)
    $u = [Text.Encoding]::Unicode.GetString($b)
    $u2 = if ($b.Length -gt 1) { [Text.Encoding]::Unicode.GetString($b, 1, $b.Length - 1) } else { '' }
    return ("$a`n$u`n$u2" -match 'sysvolume\\u\d{6}\.')
  } catch { return $false }
}

function Get-DiskVirusu([string]$Kok) {
  $sonuc = @()
  $sv = Join-Path $Kok 'sysvolume'
  if (Test-Path -LiteralPath $sv) {
    $sonuc += @(Get-ChildItem -LiteralPath $sv -Force -File -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -match '^u\d{6}\.(vbs|bat|dat|bin|dll|exe)$' })
  }
  $sonuc += @(Get-ChildItem -LiteralPath $Kok -Force -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Extension -eq '.lnk' -and (Test-VirusKisayolu $_.FullName) })
  return $sonuc
}

function Get-Diskler {
  @([IO.DriveInfo]::GetDrives() | Where-Object {
    $_.IsReady -and ("$($_.DriveType)" -in 'Removable','Fixed') -and
    ($_.Name.TrimEnd('\') -ne $env:SystemDrive) } | ForEach-Object { $_.Name })
}

# --- Temizlik -------------------------------------------------------------
function Clear-Disk2([string]$Kok) {
  # Yalnızca virüsün kendi dosyalarını siler. Çekimlere dokunmaz.
  $bulunan = @(Get-DiskVirusu $Kok)
  if ($bulunan.Count -eq 0) { return $false }
  Yaz "$Kok içinde virüs bulundu, siliniyor." 'Yellow'
  foreach ($f in $bulunan) {
    try { Remove-Item -LiteralPath $f.FullName -Force -ErrorAction Stop; Yaz "  silindi: $($f.FullName)" }
    catch { Yaz "  SİLİNEMEDİ: $($f.FullName) - $($_.Exception.Message)" 'Red' }
  }
  $sv = Join-Path $Kok 'sysvolume'
  if ((Test-Path -LiteralPath $sv) -and -not (Get-ChildItem -LiteralPath $sv -Force)) {
    Remove-Item -LiteralPath $sv -Force -ErrorAction SilentlyContinue
  }
  $ud = Join-Path $Kok 'USB Drive'
  if (Test-Path -LiteralPath $ud) {
    try {
      $k = Get-Item -LiteralPath $ud -Force
      $k.Attributes = [IO.FileAttributes]::Directory
      Yaz "  çekimlerin olduğu klasör görünür yapıldı: $ud" 'Green'
    } catch { Yaz "  klasör görünür yapılamadı: $ud" 'Red' }
  }
  return $true
}

function Clear-Istisna {
  foreach ($y in (Get-KotuIstisna)) {
    try { Remove-MpPreference -ExclusionPath $y -ErrorAction Stop; Yaz "Defender istisnası kaldırıldı: $y" 'Yellow' }
    catch { Yaz "İstisna KALDIRILAMADI: $y - $($_.Exception.Message)" 'Red' }
  }
}

function Clear-Bilgisayar {
  foreach ($s in (Get-VirusServisi)) {
    & sc.exe stop $s | Out-Null
    & sc.exe delete $s | Out-Null
    if ($LASTEXITCODE -eq 0) { Yaz "Virüs servisi kaldırıldı: $s" 'Yellow' }
    else { Yaz "Virüs servisi KALDIRILAMADI: $s" 'Red' }
  }
  $kar = Join-Path $Klasor 'karantina'
  foreach ($f in (Get-VirusDosyasi)) {
    if (-not $f.PSIsContainer -and (Get-AuthenticodeSignature -LiteralPath $f.FullName).Status -eq 'Valid') {
      Yaz "İmzalı dosya, dokunulmadı: $($f.FullName)" 'Yellow'; continue
    }
    try {
      New-Item -ItemType Directory -Path $kar -Force | Out-Null
      Move-Item -LiteralPath $f.FullName -Destination (Join-Path $kar ("{0}_{1:yyyyMMddHHmmss}.virus" -f $f.Name, (Get-Date))) -Force -ErrorAction Stop
      Yaz "Virüs dosyası karantinaya alındı: $($f.FullName)" 'Yellow'
    } catch { Yaz "Virüs dosyası TAŞINAMADI: $($f.FullName) - $($_.Exception.Message)" 'Red' }
  }
}

function Get-Kalinti {
  $l = @()
  foreach ($f in (Get-VirusDosyasi)) { $l += "dosya: $($f.FullName)" }
  foreach ($s in (Get-VirusServisi)) { $l += "servis: $s" }
  if (Test-SahteWindowsKlasoru)      { $l += 'sahte "C:\Windows " klasörü' }
  try { foreach ($y in (Get-KotuIstisna)) { $l += "Defender istisnası: $y" } }
  catch { $l += 'Defender ayarları okunamadı' }
  foreach ($d in (Get-Diskler)) { foreach ($f in (Get-DiskVirusu $d)) { $l += "disk: $($f.FullName)" } }
  return $l
}

function Test-Defender {
  try { $s = Get-MpComputerStatus -ErrorAction Stop; return ($s.AntivirusEnabled -and $s.RealTimeProtectionEnabled) }
  catch { return $false }
}

# === ANA AKIS ===
$ErrorActionPreference = 'Continue'
$Host.UI.RawUI.WindowTitle = $Baslik

if ($Asama -eq 1) {
  Set-Content -LiteralPath $Rapor -Value "CoinMiner Yok Edici raporu - $env:COMPUTERNAME" -Encoding UTF8
  Yaz 'Bilgisayar ve takılı diskler kontrol ediliyor...' 'Cyan'

  if (-not (Test-Defender)) {
    Yaz 'Windows Defender kapalı ya da başka bir antivirüs kurulu.' 'Red'
    [void](Mesaj "Windows Defender kapalı ya da çalışmıyor.`n`nÖnce Windows Güvenliği'nden açın, sonra bu dosyayı yeniden çalıştırın. Hiçbir şey değiştirilmedi." 'Error')
    exit 1
  }

  $k = @(Get-Kalinti)
  foreach ($x in $k) { Yaz "BULUNDU -> $x" 'Yellow' }
  $pcVirus = @($k | Where-Object { $_ -notlike 'disk:*' }).Count -gt 0

  if ($pcVirus) {
    $soru = "BU BİLGİSAYARDA VİRÜS İZİ BULUNDU.`n`nTemizlik için bilgisayar YENİDEN BAŞLAYACAK ve yaklaşık 15 dakika taranacak.`n`nAçık işlerinizi kaydedin, diskleri takılı bırakın.`n`nBaşlansın mı?"
    $simge = 'Warning'
  } else {
    foreach ($d in (Get-Diskler)) { [void](Clear-Disk2 $d) }
    $kalan = @(Get-Kalinti)
    if ($kalan.Count) {
      foreach ($x in $kalan) { Yaz "KALDI -> $x" 'Red' }
      $durum = 'Diskte SİLİNEMEYEN virüs dosyası kaldı (rapora bakın).'
    }
    elseif ($k.Count) { $durum = 'Diskteki virüs silindi. Bilgisayarda bilinen iz yok.' }
    else { $durum = 'Bilgisayarda ve disklerde bu virüsün bilinen izi yok.' }
    Yaz $durum 'Green'
    $soru = "$durum`n`nYine de yeniden başlatıp derin tarama yapılsın mı? (yaklaşık 15 dakika)`n`nHayır derseniz işlem burada biter."
    $simge = 'Question'
  }

  if ((Mesaj $soru $simge 'YesNo') -ne 'Yes') { Yaz 'Yeniden başlatma istenmedi, işlem bitti.'; exit 0 }

  # Yalnızca vMix'in kendisi sayılır; yardımcı programları (kontrol, KJ vb.) sayılmaz.
  if (Get-Process -Name 'vMix','vMix64' -ErrorAction SilentlyContinue) {
    Yaz 'vMix açık, canlı yayın olup olmadığı soruldu.' 'Yellow'
    if ((Mesaj "Bu bilgisayarda vMix açık.`n`nŞu an CANLI YAYIN varsa Hayır deyin, yayın kesilmesin.`n`nCanlı yayın yoksa Evet deyin, bilgisayar yeniden başlayacak." 'Warning' 'YesNo') -ne 'Yes') {
      Yaz 'Canlı yayın nedeniyle yeniden başlatılmadı.' 'Yellow'
      exit 0
    }
  }

  Clear-Istisna
  Yaz 'Defender güncelleniyor...' 'Cyan'
  try { Update-MpSignature -ErrorAction Stop; Yaz 'Defender güncellendi.' }
  catch { Yaz "Defender güncellenemedi, eldeki sürümle devam ediliyor: $($_.Exception.Message)" 'Yellow' }

  try {
    $ps = Join-Path $System32 'WindowsPowerShell\v1.0\powershell.exe'
    $act = New-ScheduledTaskAction -Execute $ps -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$Klasor\temizlik.ps1`" -Asama 2"
    $trg = New-ScheduledTaskTrigger -AtLogOn
    $prn = New-ScheduledTaskPrincipal -GroupId 'S-1-5-32-544' -RunLevel Highest
    $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 12)
    Register-ScheduledTask -TaskName $Gorev -Action $act -Trigger $trg -Principal $prn -Settings $set -Force -ErrorAction Stop | Out-Null
    Clear-Istisna
    Yaz 'Derin tarama başlatılıyor, bilgisayar yeniden başlayacak...' 'Cyan'
    Start-MpWDOScan -ErrorAction Stop
    Start-Sleep -Seconds 300
    throw 'Bilgisayar 5 dakika içinde yeniden başlamadı.'
  } catch {
    Unregister-ScheduledTask -TaskName $Gorev -Confirm:$false -ErrorAction SilentlyContinue
    Yaz "Derin tarama başlatılamadı: $($_.Exception.Message)" 'Red'
    [void](Mesaj "Derin tarama başlatılamadı. TEMİZLİK TAMAMLANMADI.`n`nRapor açılacak, Claude'a gönderin." 'Error')
    Start-Process notepad.exe -ArgumentList "`"$Rapor`""
    exit 1
  }
}

# --- Asama 2: yeniden başladıktan sonra -----------------------------------
Unregister-ScheduledTask -TaskName $Gorev -Confirm:$false -ErrorAction SilentlyContinue
Yaz 'Bilgisayar açıldı, temizliğe devam ediliyor. Bu pencereyi kapatmayın.' 'Cyan'
for ($i = 0; $i -lt 24 -and -not (Test-Defender); $i++) { Start-Sleep -Seconds 5 }

$sorun = @()
if (-not (Test-Defender)) { $sorun += 'Windows Defender çalışmıyor' }
Clear-Istisna
Clear-Bilgisayar

foreach ($d in (Get-Diskler)) {
  if (Clear-Disk2 $d) {
    Yaz "$d Defender ile taranıyor..." 'Cyan'
    try { Start-MpScan -ScanType CustomScan -ScanPath $d -ErrorAction Stop }
    catch { $sorun += "$d taranamadı"; Yaz "$d taranamadı: $($_.Exception.Message)" 'Red' }
  }
}

Yaz 'Bilgisayarda hızlı tarama yapılıyor, birkaç dakika sürebilir...' 'Cyan'
try { Start-MpScan -ScanType QuickScan -ErrorAction Stop }
catch { $sorun += 'hızlı tarama yapılamadı'; Yaz "Hızlı tarama yapılamadı: $($_.Exception.Message)" 'Red' }

$sorun += @(Get-Kalinti)
[System.Media.SystemSounds]::Exclamation.Play()
if ($sorun.Count -eq 0) {
  Yaz 'SONUÇ: Bu virüsün bilinen izi kalmadı.' 'Green'
  [void](Mesaj "TEMİZLİK BİTTİ.`n`nBu virüsün bilinen izi kalmadı.`nDiskleri kullanabilirsiniz." 'Information')
} else {
  foreach ($x in $sorun) { Yaz "SORUN -> $x" 'Red' }
  [void](Mesaj "TEMİZLİK TAMAMLANAMADI.`n`n$($sorun -join "`n")`n`nRapor açılacak, Claude'a gönderin. Diskleri başka bilgisayara takmayın." 'Error')
  Start-Process notepad.exe -ArgumentList "`"$Rapor`""
}

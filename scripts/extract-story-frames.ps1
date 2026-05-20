# Extrae frames JPEG para scrollytelling (20 fps, 60 frames por acto)
# Requiere ffmpeg en PATH

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

$acts = @(
  @{ slug = "act-1"; video = "act-1.mp4" },
  @{ slug = "act-2"; video = "act-2.mp4" },
  @{ slug = "act-3"; video = "act-3.mp4" }
)

if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  Write-Error "ffmpeg no está en PATH."
}

foreach ($act in $acts) {
  $videoPath = Join-Path $root "assets\video\$($act.video)"
  if (-not (Test-Path $videoPath)) {
    Write-Warning "No encontrado: $videoPath"
    continue
  }

  $outDir = Join-Path $root "assets\frames\$($act.slug)"
  New-Item -ItemType Directory -Force -Path $outDir | Out-Null

  $pattern = Join-Path $outDir "frame-%04d.jpg"
  ffmpeg -y -i $videoPath -vf "fps=20,scale=1280:-2" -q:v 4 -frames:v 60 $pattern

  $frames = Get-ChildItem $outDir -Filter "frame-*.jpg" | Sort-Object Name
  $list = $frames | ForEach-Object { "assets/frames/$($act.slug)/$($_.Name)" }

  $manifest = [ordered]@{
    slug       = $act.slug
    fps        = 20
    width      = 1280
    height     = 720
    frameCount = $frames.Count
    frames     = $list
  }

  $jsonPath = Join-Path $outDir "manifest.json"
  $json = $manifest | ConvertTo-Json -Depth 5
  [System.IO.File]::WriteAllText($jsonPath, $json, [System.Text.UTF8Encoding]::new($false))
  Write-Host "OK $($act.slug): $($frames.Count) frames -> $jsonPath"
}

Write-Host "Listo. Recarga la home para activar modo frames."

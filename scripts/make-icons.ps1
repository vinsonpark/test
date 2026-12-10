# PWA icon generator (run to regenerate icons/ PNGs)
Add-Type -AssemblyName System.Drawing

function New-PwaIcon([int]$size, [string]$outPath) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

  # background: gradient matching the page theme
  $rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $rect,
    [System.Drawing.Color]::FromArgb(255, 30, 58, 138),
    [System.Drawing.Color]::FromArgb(255, 124, 58, 237),
    [System.Drawing.Drawing2D.LinearGradientMode]::ForwardDiagonal)
  $g.FillRectangle($brush, $rect)

  # centered text
  $style = [System.Drawing.FontStyle]::Bold
  $fontSize = [single][Math]::Max(12, [int]($size * 0.28))
  $font = [System.Drawing.Font]::new('Segoe UI', $fontSize, $style)

  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = 'Center'
  $sf.LineAlignment = 'Center'
  $rectF = New-Object System.Drawing.RectangleF 0, 0, $size, $size
  $g.DrawString('PWA', $font, [System.Drawing.Brushes]::White, $rectF, $sf)

  $g.Dispose()
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Host "created $outPath ($size x $size)"
}

$root = Split-Path -Parent $PSScriptRoot
$iconsDir = Join-Path $root 'icons'
New-Item -ItemType Directory -Force -Path $iconsDir | Out-Null
New-PwaIcon 192 (Join-Path $iconsDir 'icon-192.png')
New-PwaIcon 512 (Join-Path $iconsDir 'icon-512.png')

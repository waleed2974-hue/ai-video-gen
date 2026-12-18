Add-Type -AssemblyName System.Drawing

function New-RoundedRectPath {
  param(
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$Radius
  )

  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $diameter = $Radius * 2
  $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
  $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
  $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

function Add-RadialGlow {
  param(
    [System.Drawing.Graphics]$Graphics,
    [float]$CenterX,
    [float]$CenterY,
    [float]$Radius,
    [System.Drawing.Color]$CenterColor
  )

  $ellipse = New-Object System.Drawing.Drawing2D.GraphicsPath
  $ellipse.AddEllipse($CenterX - $Radius, $CenterY - $Radius, $Radius * 2, $Radius * 2)
  $brush = New-Object System.Drawing.Drawing2D.PathGradientBrush($ellipse)
  $brush.CenterColor = $CenterColor
  $transparent = [System.Drawing.Color]::FromArgb(0, $CenterColor.R, $CenterColor.G, $CenterColor.B)
  $brush.SurroundColors = @($transparent)
  $Graphics.FillPath($brush, $ellipse)
  $brush.Dispose()
  $ellipse.Dispose()
}

function New-AppIcon {
  param([int]$Size, [string]$OutputPath)

  $bitmap = New-Object System.Drawing.Bitmap($Size, $Size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.Clear([System.Drawing.Color]::Transparent)

  $scale = $Size / 512.0
  $outer = New-RoundedRectPath (18 * $scale) (18 * $scale) (476 * $scale) (476 * $scale) (112 * $scale)

  $backgroundRect = New-Object System.Drawing.RectangleF(0, 0, $Size, $Size)
  $background = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $backgroundRect,
    [System.Drawing.Color]::FromArgb(255, 21, 25, 38),
    [System.Drawing.Color]::FromArgb(255, 5, 6, 10),
    52.0
  )
  $graphics.FillPath($background, $outer)

  $graphics.SetClip($outer)
  Add-RadialGlow $graphics (390 * $scale) (80 * $scale) (250 * $scale) ([System.Drawing.Color]::FromArgb(100, 139, 92, 246))
  Add-RadialGlow $graphics (140 * $scale) (430 * $scale) (270 * $scale) ([System.Drawing.Color]::FromArgb(85, 245, 158, 11))
  $graphics.ResetClip()

  $rim = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(60, 255, 255, 255), (2.0 * $scale))
  $graphics.DrawPath($rim, $outer)
  $rim.Dispose()

  $play = New-Object System.Drawing.Drawing2D.GraphicsPath
  $play.AddPolygon(@(
    (New-Object System.Drawing.PointF((197 * $scale), (143 * $scale))),
    (New-Object System.Drawing.PointF((197 * $scale), (369 * $scale))),
    (New-Object System.Drawing.PointF((388 * $scale), (256 * $scale)))
  ))

  $playBounds = New-Object System.Drawing.RectangleF((190 * $scale), (140 * $scale), (205 * $scale), (235 * $scale))
  $playBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $playBounds,
    [System.Drawing.Color]::FromArgb(255, 255, 232, 170),
    [System.Drawing.Color]::FromArgb(255, 245, 158, 11),
    58.0
  )
  $graphics.FillPath($playBrush, $play)
  $playBrush.Dispose()
  $play.Dispose()

  $gloss = New-Object System.Drawing.Drawing2D.GraphicsPath
  $gloss.AddPolygon(@(
    (New-Object System.Drawing.PointF((197 * $scale), (143 * $scale))),
    (New-Object System.Drawing.PointF((292 * $scale), (220 * $scale))),
    (New-Object System.Drawing.PointF((197 * $scale), (256 * $scale)))
  ))
  $glossBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(28, 255, 255, 255))
  $graphics.FillPath($glossBrush, $gloss)
  $glossBrush.Dispose()
  $gloss.Dispose()

  $barBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(120, 255, 255, 255))
  $topBar = New-RoundedRectPath (116 * $scale) (116 * $scale) (72 * $scale) (10 * $scale) (5 * $scale)
  $bottomBar = New-RoundedRectPath (116 * $scale) (386 * $scale) (72 * $scale) (10 * $scale) (5 * $scale)
  $graphics.FillPath($barBrush, $topBar)
  $graphics.FillPath($barBrush, $bottomBar)
  $barBrush.Dispose()
  $topBar.Dispose()
  $bottomBar.Dispose()

  $directory = Split-Path -Parent $OutputPath
  if ($directory -and -not (Test-Path $directory)) {
    New-Item -ItemType Directory -Path $directory | Out-Null
  }

  $bitmap.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $outer.Dispose()
  $background.Dispose()
  $bitmap.Dispose()
}

New-AppIcon -Size 512 -OutputPath (Join-Path $PSScriptRoot '..\build\icon.png')
New-AppIcon -Size 256 -OutputPath (Join-Path $PSScriptRoot '..\build\icon-256.png')

$png = [System.IO.File]::ReadAllBytes((Join-Path $PSScriptRoot '..\build\icon-256.png'))
$icoPath = Join-Path $PSScriptRoot '..\build\icon.ico'
$stream = [System.IO.File]::Create($icoPath)
$writer = New-Object System.IO.BinaryWriter($stream)
$writer.Write([UInt16]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]1)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]32)
$writer.Write([UInt32]$png.Length)
$writer.Write([UInt32]22)
$writer.Write($png)
$writer.Flush()
$writer.Close()
$stream.Close()

Remove-Item (Join-Path $PSScriptRoot '..\build\icon-256.png')
Write-Output 'Created build/icon.png (512x512) and build/icon.ico (256x256).'

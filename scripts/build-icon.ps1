# Rebuild the Windows icon from the studio's existing gold serif monogram.
Add-Type -AssemblyName System.Drawing
$iconDirectory = Join-Path $PSScriptRoot '..\desktop\assets'
[IO.Directory]::CreateDirectory($iconDirectory) | Out-Null
$iconImages = @()
foreach ($iconSize in @(16, 32, 48, 64, 128, 256)) {
  $bitmap = [Drawing.Bitmap]::new($iconSize, $iconSize)
  $graphics = [Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $graphics.Clear([Drawing.ColorTranslator]::FromHtml('#181d23'))
  $gold = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#c9aa7b'))
  $font = [Drawing.Font]::new('Georgia', [single]($iconSize * 0.75), [Drawing.FontStyle]::Italic, [Drawing.GraphicsUnit]::Pixel)
  $smallFont = [Drawing.Font]::new('Georgia', [single]($iconSize * 0.52), [Drawing.FontStyle]::Italic, [Drawing.GraphicsUnit]::Pixel)
  $graphics.DrawString('s', $font, $gold, [single]($iconSize * 0.13), [single]($iconSize * 0.005))
  $graphics.DrawString('r', $smallFont, $gold, [single]($iconSize * 0.42), [single]($iconSize * 0.20))
  $png = [IO.MemoryStream]::new()
  $bitmap.Save($png, [Drawing.Imaging.ImageFormat]::Png)
  $iconImages += ,@{ Size = $iconSize; Bytes = $png.ToArray() }
  if ($iconSize -eq 256) { $bitmap.Save((Join-Path $iconDirectory 'icon.png'), [Drawing.Imaging.ImageFormat]::Png) }
  $png.Dispose(); $font.Dispose(); $smallFont.Dispose(); $gold.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
$stream = [IO.File]::Create((Join-Path $iconDirectory 'icon.ico'))
$writer = [IO.BinaryWriter]::new($stream)
$writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]$iconImages.Count)
$offset = 6 + 16 * $iconImages.Count
foreach ($item in $iconImages) {
  $dimension = if ($item.Size -eq 256) { 0 } else { $item.Size }
  $writer.Write([byte]$dimension); $writer.Write([byte]$dimension); $writer.Write([uint16]0)
  $writer.Write([uint16]1); $writer.Write([uint16]32); $writer.Write([uint32]$item.Bytes.Length); $writer.Write([uint32]$offset)
  $offset += $item.Bytes.Length
}
foreach ($item in $iconImages) { $writer.Write([byte[]]$item.Bytes) }
$writer.Dispose()

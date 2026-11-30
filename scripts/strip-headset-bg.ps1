Add-Type -AssemblyName System.Drawing
$srcPath = "C:\Users\Salvatore\.cursor\projects\e-challengeDeoVR\assets\image-705a443e-1486-4220-9b35-5ff9875cbbf3.png"
$outPath = "e:\challengeDeoVR\public\welcome-headset.png"
$bmp = [System.Drawing.Bitmap]::FromFile($srcPath)
$w = $bmp.Width
$h = $bmp.Height
$out = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

# copy source
for ($y = 0; $y -lt $h; $y++) {
  for ($x = 0; $x -lt $w; $x++) {
    $out.SetPixel($x, $y, $bmp.GetPixel($x, $y))
  }
}
$bmp.Dispose()

function Test-Bg([System.Drawing.Color]$c) {
  # flat near-black / near-white plate (the original plate is black)
  return ($c.R -lt 28 -and $c.G -lt 28 -and $c.B -lt 28)
}

$visited = New-Object "bool[,]" $w, $h
$queue = New-Object System.Collections.Generic.Queue[int]
function Enqueue([int]$x, [int]$y) {
  if ($x -lt 0 -or $y -lt 0 -or $x -ge $w -or $y -ge $h) { return }
  if ($visited[$x, $y]) { return }
  $c = $out.GetPixel($x, $y)
  if (-not (Test-Bg $c)) { return }
  $visited[$x, $y] = $true
  $queue.Enqueue(($y * $w) + $x)
}

# flood from every edge pixel that looks like plate background
for ($x = 0; $x -lt $w; $x++) { Enqueue $x 0; Enqueue $x ($h - 1) }
for ($y = 0; $y -lt $h; $y++) { Enqueue 0 $y; Enqueue ($w - 1) $y }

while ($queue.Count -gt 0) {
  $i = $queue.Dequeue()
  $x = $i % $w
  $y = [int][Math]::Floor($i / $w)
  $out.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
  Enqueue ($x + 1) $y
  Enqueue ($x - 1) $y
  Enqueue $x ($y + 1)
  Enqueue $x ($y - 1)
}

# soft fringe: any remaining near-black adjacent to transparent gets feathered
for ($y = 1; $y -lt $h - 1; $y++) {
  for ($x = 1; $x -lt $w - 1; $x++) {
    $c = $out.GetPixel($x, $y)
    if ($c.A -eq 0) { continue }
    if (-not (Test-Bg $c)) { continue }
    $near = $false
    foreach ($dx in @(-1, 0, 1)) {
      foreach ($dy in @(-1, 0, 1)) {
        if ($out.GetPixel(($x + $dx), ($y + $dy)).A -eq 0) { $near = $true }
      }
    }
    if ($near) {
      $out.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
    }
  }
}

$out.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
$out.Dispose()
Write-Host "done $w x $h"

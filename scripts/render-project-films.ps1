param([string]$Project = '')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$ffmpegDir = Join-Path $projectRoot 'output/tools/node_modules/ffmpeg-static'
$ffprobeDir = Join-Path $projectRoot 'output/tools/node_modules/ffprobe-static/bin/win32/x64'
if (Test-Path (Join-Path $ffmpegDir 'ffmpeg.exe')) { $env:PATH = "$ffmpegDir;$ffprobeDir;$env:PATH" }
if (!(Get-Command ffmpeg -ErrorAction SilentlyContinue)) { throw 'Install FFmpeg + FFprobe or run the video tool setup in README.md.' }
$env:TEMP = (New-Item -ItemType Directory -Force output/temp).FullName
$env:TMP = $env:TEMP
if (!$env:HYPERFRAMES_BROWSER_PATH) {
  $cachedBrowser = Get-ChildItem (Join-Path $env:USERPROFILE '.cache/puppeteer/chrome-headless-shell') -Recurse -Filter chrome-headless-shell.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cachedBrowser) { $env:HYPERFRAMES_BROWSER_PATH = $cachedBrowser.FullName }
}
$env:HYPERFRAMES_EXTRACT_CACHE_DIR = (New-Item -ItemType Directory -Force output/frames-cache).FullName
New-Item -ItemType Directory -Force public/videos | Out-Null
$projects = Get-Content brag-output/projects.json -Raw | ConvertFrom-Json
if ($Project) { $projects = @($projects | Where-Object id -EQ $Project); if (!$projects.Count) { throw "Unknown project: $Project" } }
foreach ($p in $projects) {
  $id = $p.id
  $destination = Join-Path $projectRoot "brag-output/$id"
  npx --yes hyperframes@0.8.92 check "$destination/composition" --json > "output/$id-check.json"
  if ($LASTEXITCODE -ne 0) { throw "Composition checks failed: $id" }
  npx --yes hyperframes@0.8.92 render "$destination/composition" --output "$destination/brag.mp4" --quality delivery --workers 1 --fps 30
  if ($LASTEXITCODE -ne 0) { throw "Render failed: $id" }
  ffmpeg -hide_banner -loglevel error -y -ss 10.8 -i "$destination/brag.mp4" -frames:v 1 -q:v 2 "$destination/brag.jpg"
  if ($LASTEXITCODE -ne 0) { throw "Poster extraction failed: $id" }
  ffmpeg -hide_banner -loglevel error -y -i "$destination/brag.mp4" -i "$destination/brag.jpg" -filter_complex "[0:v][1:v]overlay=0:0:enable='eq(n,0)'[v]" -map '[v]' -map '0:a?' -c:v libx264 -crf 18 -preset medium -pix_fmt yuv420p -c:a copy -movflags +faststart "$destination/brag.poster.mp4"
  if ($LASTEXITCODE -ne 0) { throw "Poster baking failed: $id" }
  Move-Item -LiteralPath "$destination/brag.poster.mp4" -Destination "$destination/brag.mp4" -Force
  Copy-Item -LiteralPath "$destination/brag.mp4" -Destination "public/videos/$id.mp4"
  Copy-Item -LiteralPath "$destination/brag.jpg" -Destination "public/videos/$id.jpg"
  ffprobe -v error -show_entries 'format=duration,size:stream=codec_name,width,height,r_frame_rate' -of json "$destination/brag.mp4" > "output/$id-media.json"
  if ($LASTEXITCODE -ne 0) { throw "Media verification failed: $id" }
  Write-Output "Completed $id"
}




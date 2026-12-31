# Minimal static file server for local preview (no Node/Python needed).
# Usage: powershell -ExecutionPolicy Bypass -File tools/serve.ps1 [-Port 5173]
# With -SnapDir it also saves pictures the tests send (tools/snap.ps1 starts it that way).
param([int]$Port = 5173, [string]$SnapDir = '')

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.mjs' = 'text/javascript; charset=utf-8'; '.json' = 'application/json'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'
  '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'; '.gif' = 'image/gif'; '.ico' = 'image/x-icon'
  '.woff2' = 'font/woff2'; '.woff' = 'font/woff'; '.pdf' = 'application/pdf'; '.md' = 'text/plain; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8'
  '.mp4' = 'video/mp4'; '.mov' = 'video/quicktime'; '.webm' = 'video/webm'; '.mid' = 'audio/midi'
  '.wav' = 'audio/wav'; '.mp3' = 'audio/mpeg'; '.ogg' = 'audio/ogg'; '.ttf' = 'font/ttf'; '.csv' = 'text/csv; charset=utf-8'
}
# A picture from a test: only from the page itself (not from another website that is open), only a JPEG, at most 40 MB. Gives the answer's number.
function Save-Snap($req) {
  if ($req.Headers['Origin'] -ne "http://localhost:$Port") { return 403 }
  if ($req.ContentLength64 -lt 0 -or $req.ContentLength64 -gt 40MB) { return 413 }
  $sr = New-Object IO.StreamReader($req.InputStream); $body = $sr.ReadToEnd(); $sr.Close()
  if (-not $body.StartsWith('data:image/jpeg;base64,')) { return 415 }
  $jpg = [Convert]::FromBase64String($body.Substring(23))
  if ($jpg.Length -lt 3 -or $jpg[0] -ne 0xFF -or $jpg[1] -ne 0xD8) { return 415 }
  $name = $req.Url.AbsolutePath.Substring('/__snap/'.Length) -replace '[^A-Za-z0-9_-]', ''
  if (-not $name) { return 400 }
  [IO.File]::WriteAllBytes((Join-Path $SnapDir "$name.jpg"), $jpg); return 200
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Serving $root at http://localhost:$Port/"
try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    # only this computer: another one on the same Wi-Fi could otherwise ask for it under the name localhost
    if (-not [Net.IPAddress]::IsLoopback($ctx.Request.RemoteEndPoint.Address)) { $res.StatusCode = 403; $res.Close(); continue }
    try {
      if ($SnapDir -and $ctx.Request.HttpMethod -eq 'POST' -and $ctx.Request.Url.AbsolutePath.StartsWith('/__snap/')) { $res.StatusCode = Save-Snap $ctx.Request; $res.Close(); continue }
      $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
      if ([string]::IsNullOrEmpty($rel)) { $rel = 'index.html' }
      $path = [IO.Path]::GetFullPath((Join-Path $root $rel))
      if ((Test-Path $path -PathType Container)) { $path = Join-Path $path 'index.html' }
      if (-not $path.StartsWith($root) -or -not (Test-Path $path -PathType Leaf)) {
        $res.StatusCode = 404
        $bytes = [Text.Encoding]::UTF8.GetBytes('Not found')
      } else {
        $ext = [IO.Path]::GetExtension($path).ToLower()
        $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
        $res.Headers.Add('Cache-Control', 'no-store')
        $res.Headers.Add('Accept-Ranges', 'bytes')
        $bytes = [IO.File]::ReadAllBytes($path)
        # films and songs ask for a part of the file, so you can jump about in them
        if ($ctx.Request.Headers['Range'] -match '^bytes=(\d+)-(\d*)$') {
          $from = [long]$matches[1]; $last = $bytes.Length - 1; $to = if ($matches[2]) { [Math]::Min([long]$matches[2], $last) } else { $last }
          if ($from -le $to) {
            $part = New-Object byte[] ($to - $from + 1); [Array]::Copy($bytes, $from, $part, 0, $part.Length)
            $res.StatusCode = 206; $res.Headers.Add('Content-Range', "bytes $from-$to/$($bytes.Length)"); $bytes = $part
          }
        }
      }
      $res.ContentLength64 = $bytes.Length
      # sent in the background: a song that the browser takes in slowly must not hold up the rest of the page
      if ($ctx.Request.HttpMethod -eq 'HEAD') { $res.Close() } else { $res.Close($bytes, $false) }
    } catch {
      try { $res.StatusCode = 500; $res.Close() } catch { }
    }
  }
} finally {
  $listener.Stop()
}

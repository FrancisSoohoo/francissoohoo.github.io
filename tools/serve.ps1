# Minimal static file server for local preview (no Node/Python needed).
# Usage: powershell -ExecutionPolicy Bypass -File tools/serve.ps1 [-Port 5173]
param([int]$Port = 5173)

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.mjs' = 'text/javascript; charset=utf-8'; '.json' = 'application/json'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'
  '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'; '.gif' = 'image/gif'; '.ico' = 'image/x-icon'
  '.woff2' = 'font/woff2'; '.woff' = 'font/woff'; '.pdf' = 'application/pdf'; '.md' = 'text/plain; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8'
  '.mp4' = 'video/mp4'; '.mov' = 'video/quicktime'; '.webm' = 'video/webm'; '.mid' = 'audio/midi'
  '.wav' = 'audio/wav'; '.mp3' = 'audio/mpeg'; '.ogg' = 'audio/ogg'; '.ttf' = 'font/ttf'; '.csv' = 'text/csv; charset=utf-8'
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Serving $root at http://localhost:$Port/"
try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    try {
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

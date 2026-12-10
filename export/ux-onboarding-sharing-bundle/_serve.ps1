param(
  [int]$Port = 18765,
  [string]$Root = $PSScriptRoot
)

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Host "本地演示服务已启动：http://127.0.0.1:$Port/Design/ux-onboarding-sharing/index.html" -ForegroundColor Green
Write-Host "演示结束后直接关闭本窗口即可停止服务。" -ForegroundColor Gray

Start-Process "http://127.0.0.1:$Port/Design/ux-onboarding-sharing/index.html"

$mime = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".py"   = "text/plain; charset=utf-8"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".gif"  = "image/gif"
  ".svg"  = "image/svg+xml"
  ".mp4"  = "video/mp4"
  ".json" = "application/json; charset=utf-8"
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    try {
      $rel = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath.TrimStart('/'))
      if ([string]::IsNullOrWhiteSpace($rel)) { $rel = "Design/ux-onboarding-sharing/index.html" }
      $full = Join-Path $Root ($rel -replace '/', '\')
      if (Test-Path $full -PathType Leaf) {
        $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
        $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }
        $res.AddHeader("Accept-Ranges", "bytes")
        $fi = Get-Item $full
        $len = $fi.Length
        $range = $req.Headers["Range"]
        $fs = [System.IO.File]::OpenRead($full)
        try {
          if ($range -and $range -match "bytes=(\d+)-(\d*)") {
            $start = [int64]$Matches[1]
            $end = if ($Matches[2]) { [int64]$Matches[2] } else { $len - 1 }
            if ($end -ge $len) { $end = $len - 1 }
            $chunk = $end - $start + 1
            $res.StatusCode = 206
            $res.AddHeader("Content-Range", "bytes $start-$end/$len")
            $res.ContentLength64 = $chunk
            $fs.Seek($start, [System.IO.SeekOrigin]::Begin) | Out-Null
            $buf = New-Object byte[] 65536
            $rem = $chunk
            while ($rem -gt 0) {
              $read = $fs.Read($buf, 0, [int][Math]::Min($buf.Length, $rem))
              if ($read -le 0) { break }
              $res.OutputStream.Write($buf, 0, $read)
              $rem -= $read
            }
          } else {
            $res.StatusCode = 200
            $res.ContentLength64 = $len
            $fs.CopyTo($res.OutputStream)
          }
        } finally {
          $fs.Dispose()
        }
      } else {
        $res.StatusCode = 404
      }
    } catch {
      try { $res.StatusCode = 500 } catch {}
    } finally {
      try { $res.OutputStream.Close() } catch {}
    }
  }
} finally {
  $listener.Stop()
}

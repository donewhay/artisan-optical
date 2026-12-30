param(
    [int]$Port = 8787,
    [switch]$NoOpen
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "Artisan Optical Pro CMS Server running at $prefix"
if (-not $NoOpen) {
    Start-Process $prefix
}

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".png"  = "image/png"
    ".svg"  = "image/svg+xml"
    ".webp" = "image/webp"
    ".ico"  = "image/x-icon"
}

function Send-Json($ctx, [int]$status, [string]$jsonText) {
    $ctx.Response.StatusCode = $status
    $ctx.Response.ContentType = "application/json; charset=utf-8"
    $ctx.Response.Headers.Add("Cache-Control", "no-store")
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($jsonText)
    $ctx.Response.ContentLength64 = $bytes.Length
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.Close()
}

function Read-Body($ctx) {
    $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
    $body = $reader.ReadToEnd()
    $reader.Dispose()
    return $body
}

try {
    while ($listener.IsListening) {
        $ctx = $listener.GetContext()
        $method = $ctx.Request.HttpMethod.ToUpperInvariant()
        $rawPath = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)

        # ---- API 1: 健康檢查 ----
        if ($method -eq "GET" -and $rawPath -eq "/api/health") {
            Send-Json $ctx 200 '{"ok":true,"mode":"local-cms-pro","version":"2.0"}'
            continue
        }

        # ---- API 2: 列出圖庫 (內建 + 已上傳) ----
        if ($method -eq "GET" -and $rawPath -eq "/api/media") {
            try {
                $imgRoot = Join-Path $root "assets\images"
                $uploadRoot = Join-Path $imgRoot "uploads"
                $items = @()

                if (Test-Path $uploadRoot) {
                    Get-ChildItem -Path $uploadRoot -File | Where-Object { $_.Extension -match '^\.(jpg|jpeg|png|webp)$' } | Sort-Object LastWriteTime -Descending | ForEach-Object {
                        $items += @{
                            path = "assets/images/uploads/$($_.Name)"
                            name = $_.Name
                            group = "uploads"
                            deletable = $true
                            sizeKB = [Math]::Round($_.Length / 1024, 1)
                        }
                    }
                }
                if (Test-Path $imgRoot) {
                    Get-ChildItem -Path $imgRoot -File | Where-Object { $_.Extension -match '^\.(jpg|jpeg|png|webp)$' } | Sort-Object Name | ForEach-Object {
                        $items += @{
                            path = "assets/images/$($_.Name)"
                            name = $_.Name
                            group = "builtin"
                            deletable = $false
                            sizeKB = [Math]::Round($_.Length / 1024, 1)
                        }
                    }
                }
                $json = @{ ok = $true; items = $items } | ConvertTo-Json -Depth 4 -Compress
                Send-Json $ctx 200 $json
            } catch {
                Send-Json $ctx 500 '{"ok":false,"items":[]}'
            }
            continue
        }

        # ---- API 3: 儲存網站設定 + 自動留下最近 10 版歷史時光機快照 ----
        if ($method -eq "POST" -and $rawPath -eq "/api/save-data") {
            try {
                $body = Read-Body $ctx
                $null = $body | ConvertFrom-Json

                $dataDir = Join-Path $root "data"
                $historyDir = Join-Path $dataDir "history"
                if (-not (Test-Path $historyDir)) {
                    New-Item -ItemType Directory -Force -Path $historyDir | Out-Null
                }

                # 儲存歷史版本快照 (保留最新 10 份)
                $stamp = Get-Date -Format "yyyyMMdd_HHmmss"
                $snapPath = Join-Path $historyDir "snap_$stamp.json"
                [System.IO.File]::WriteAllText($snapPath, $body, (New-Object System.Text.UTF8Encoding($false)))

                $snaps = Get-ChildItem -Path $historyDir -Filter "snap_*.json" | Sort-Object LastWriteTime -Descending
                if ($snaps.Count -gt 10) {
                    $snaps | Select-Object -Skip 10 | Remove-Item -Force
                }

                $header = "/* Artisan Optical Site CMS Data - Updated $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') */`r`nwindow.ARTISAN_DATA = "
                $jsContent = $header + $body + ";`r`n"
                $targetFile = Join-Path $dataDir "site-data.js"
                [System.IO.File]::WriteAllText($targetFile, $jsContent, (New-Object System.Text.UTF8Encoding($false)))

                Send-Json $ctx 200 ('{"ok":true,"snapshot":"snap_' + $stamp + '.json"}')
            } catch {
                Send-Json $ctx 400 ('{"ok":false,"error":"' + ($_.Exception.Message -replace '"', '\"') + '"}')
            }
            continue
        }

        # ---- API 4: 取得歷史版本時光機清單 ----
        if ($method -eq "GET" -and $rawPath -eq "/api/history") {
            try {
                $historyDir = Join-Path $root "data\history"
                $list = @()
                if (Test-Path $historyDir) {
                    Get-ChildItem -Path $historyDir -Filter "snap_*.json" | Sort-Object LastWriteTime -Descending | Select-Object -First 10 | ForEach-Object {
                        $list += @{
                            id = $_.Name
                            time = $_.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss")
                            sizeKB = [Math]::Round($_.Length / 1024, 1)
                        }
                    }
                }
                $json = @{ ok = $true; history = $list } | ConvertTo-Json -Depth 4 -Compress
                Send-Json $ctx 200 $json
            } catch {
                Send-Json $ctx 500 '{"ok":false,"history":[]}'
            }
            continue
        }

        # ---- API 5: 還原指定歷史版本 ----
        if ($method -eq "POST" -and $rawPath -eq "/api/restore-history") {
            try {
                $payload = (Read-Body $ctx) | ConvertFrom-Json
                $snapId = [string]$payload.id
                if ($snapId -notmatch '^snap_[0-9_]+\.json$') {
                    Send-Json $ctx 400 '{"ok":false,"error":"Invalid snapshot id"}'
                    continue
                }
                $snapFile = Join-Path $root "data\history\$snapId"
                if (-not (Test-Path $snapFile)) {
                    Send-Json $ctx 404 '{"ok":false,"error":"Snapshot not found"}'
                    continue
                }
                $snapJson = [System.IO.File]::ReadAllText($snapFile, [System.Text.Encoding]::UTF8)
                $header = "/* Artisan Optical Site CMS Data - Restored from $snapId */`r`nwindow.ARTISAN_DATA = "
                [System.IO.File]::WriteAllText((Join-Path $root "data\site-data.js"), ($header + $snapJson + ";`r`n"), (New-Object System.Text.UTF8Encoding($false)))
                Send-Json $ctx 200 ('{"ok":true,"data":' + $snapJson + '}')
            } catch {
                Send-Json $ctx 400 ('{"ok":false,"error":"' + ($_.Exception.Message -replace '"', '\"') + '"}')
            }
            continue
        }

        # ---- API 6: 上傳圖片到 assets/images/uploads/ ----
        if ($method -eq "POST" -and $rawPath -eq "/api/upload-image") {
            try {
                $payload = (Read-Body $ctx) | ConvertFrom-Json
                $dataUrl = [string]$payload.dataUrl
                if ($dataUrl -match '^data:image/(jpeg|jpg|png|webp);base64,(.+)$') {
                    $ext = if ($Matches[1] -eq 'jpeg') { 'jpg' } else { $Matches[1] }
                    $imgBytes = [Convert]::FromBase64String($Matches[2])
                    $uploadDir = Join-Path $root "assets\images\uploads"
                    if (-not (Test-Path $uploadDir)) {
                        New-Item -ItemType Directory -Force -Path $uploadDir | Out-Null
                    }
                    $fileName = "img_" + (Get-Date -Format "yyyyMMdd_HHmmss") + "_" + (Get-Random -Minimum 100 -Maximum 999) + "." + $ext
                    $destPath = Join-Path $uploadDir $fileName
                    [System.IO.File]::WriteAllBytes($destPath, $imgBytes)
                    $relUrl = "assets/images/uploads/$fileName"
                    Send-Json $ctx 200 ('{"ok":true,"path":"' + $relUrl + '"}')
                } else {
                    Send-Json $ctx 400 '{"ok":false,"error":"Invalid image dataUrl"}'
                }
            } catch {
                Send-Json $ctx 400 ('{"ok":false,"error":"' + ($_.Exception.Message -replace '"', '\"') + '"}')
            }
            continue
        }

        # ---- API 7: 刪除已上傳的舊圖 (僅限 uploads 目錄) ----
        if ($method -eq "POST" -and $rawPath -eq "/api/delete-image") {
            try {
                $payload = (Read-Body $ctx) | ConvertFrom-Json
                $relPath = [string]$payload.path
                if ($relPath -match '^assets/images/uploads/([a-zA-Z0-9_.-]+)$') {
                    $target = Join-Path $root ("assets\images\uploads\" + $Matches[1])
                    if (Test-Path $target) {
                        Remove-Item -Path $target -Force
                    }
                    Send-Json $ctx 200 '{"ok":true}'
                } else {
                    Send-Json $ctx 400 '{"ok":false,"error":"Only uploaded images can be deleted"}'
                }
            } catch {
                Send-Json $ctx 400 '{"ok":false}'
            }
            continue
        }

        # ---- 靜態檔案服務 ----
        $reqPath = $rawPath.TrimStart('/')
        if ([string]::IsNullOrWhiteSpace($reqPath)) { $reqPath = "index.html" }
        $fullPath = Join-Path $root ($reqPath -replace '/', '\')

        if ((Test-Path $fullPath) -and -not (Get-Item $fullPath).PSIsContainer) {
            $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
            $ctx.Response.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
            $ctx.Response.Headers.Add("Cache-Control", "no-store")
            $bytes = [System.IO.File]::ReadAllBytes($fullPath)
            $ctx.Response.ContentLength64 = $bytes.Length
            $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            $ctx.Response.StatusCode = 404
            $msg = [System.Text.Encoding]::UTF8.GetBytes("Not Found: $reqPath")
            $ctx.Response.OutputStream.Write($msg, 0, $msg.Length)
        }
        $ctx.Response.Close()
    }
} finally {
    $listener.Stop()
}

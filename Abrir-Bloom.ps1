$ErrorActionPreference = 'Stop'
$port = 8876
$baseUrl = 'http://127.0.0.1:' + $port
$file = Join-Path $PSScriptRoot 'dist/Bloom-Workspace.html'
if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw 'Falta dist/Bloom-Workspace.html.' }

$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port)
function Send-Response($client, [string]$status, [byte[]]$bytes, [bool]$sendBody) {
    $stream = $client.GetStream()
    $head = "HTTP/1.1 $status`r`nContent-Type: text/html; charset=utf-8`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`nX-Frame-Options: DENY`r`nCross-Origin-Resource-Policy: same-origin`r`nConnection: close`r`n`r`n"
    $headers = [Text.Encoding]::ASCII.GetBytes($head)
    $stream.Write($headers, 0, $headers.Length)
    if ($sendBody) { $stream.Write($bytes, 0, $bytes.Length) }
}

$listener.Start()
try {
    Write-Host "Bloom Workspace en $baseUrl. Pulsa Ctrl+C para cerrar."
    Start-Process $baseUrl
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $client.ReceiveTimeout = 1500
            $client.SendTimeout = 2500
            $reader = [IO.StreamReader]::new($client.GetStream(), [Text.Encoding]::ASCII)
            $line = $reader.ReadLine()
            $hostHeader = ''
            for ($n = 0; $n -lt 50; $n++) {
                $header = $reader.ReadLine()
                if ([string]::IsNullOrEmpty($header)) { break }
                if ($header -match '^Host:\s*(.*)$') { $hostHeader = $Matches[1] }
            }
            if ($hostHeader -eq "127.0.0.1:$port" -and $line -match '^(GET|HEAD) / HTTP/1\.[01]$') {
                $sendBody = $Matches[1] -eq 'GET'
                Send-Response $client '200 OK' ([IO.File]::ReadAllBytes($file)) $sendBody
            } else {
                Send-Response $client '404 Not Found' ([byte[]]@()) $false
            }
        } catch [IO.IOException] {
            # El cliente puede cerrar la conexión antes de recibir respuesta.
        } finally {
            $client.Dispose()
        }
    }
} finally {
    $listener.Stop()
}

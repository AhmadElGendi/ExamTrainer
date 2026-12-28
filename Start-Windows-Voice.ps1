# Optional local-only Windows SAPI speech companion for ExamTrainer.
# TCP listener avoids requiring administrator URL reservations. No Internet listening.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$htmlPath = Join-Path $PSScriptRoot 'ExamTrainer.html'
if (-not (Test-Path -LiteralPath $htmlPath -PathType Leaf)) { throw 'ExamTrainer.html was not found beside the helper.' }
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,48765)
$listener.Start()
$synth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$synth.SetOutputToDefaultAudioDevice()
$token = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$currentId = ''
$base = 'http://127.0.0.1:48765'
Write-Host 'ExamTrainer Windows voice helper is running at' $base
Write-Host 'Keep this window open. Press Ctrl+C to stop it.'
Write-Host 'This localhost workspace has its own browser storage; import your full backup once if needed.'
Start-Process $base
try {
 while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
   $client.ReceiveTimeout=5000; $client.SendTimeout=5000
   $stream=$client.GetStream(); $stream.ReadTimeout=5000; $stream.WriteTimeout=5000
   $headersRaw=[System.Collections.Generic.List[byte]]::new(); $ending=0
   while($headersRaw.Count -lt 16384) {
    $v=$stream.ReadByte(); if($v -lt 0){throw 'Connection closed.'}; $headersRaw.Add([byte]$v)
    $want=@(13,10,13,10); if($v -eq $want[$ending]){$ending++}elseif($v -eq 13){$ending=1}else{$ending=0}; if($ending -eq 4){break}
   }
   if($ending -ne 4){throw 'Invalid headers.'}
   $lines=[System.Text.Encoding]::ASCII.GetString($headersRaw.ToArray()) -split "`r`n"
   $first=$lines[0] -split ' '; if($first.Length -lt 3){throw 'Invalid request.'}
   $method=$first[0]; $path=($first[1] -split '\?',2)[0]; $headers=@{}
   foreach($line in $lines[1..($lines.Length-1)]){ $i=$line.IndexOf(':'); if($i -gt 0){$headers[$line.Substring(0,$i).Trim().ToLowerInvariant()]=$line.Substring($i+1).Trim()} }
   if($headers['host'] -ne '127.0.0.1:48765'){throw 'Invalid host.'}
   $length=0; if($headers.ContainsKey('content-length')){$length=[int]$headers['content-length']}; if($length -lt 0 -or $length -gt 200000){throw 'Invalid body length.'}
   $bodyBytes=[byte[]]::new($length); $offset=0
   while($offset -lt $length){$n=$stream.Read($bodyBytes,$offset,$length-$offset);if($n -le 0){throw 'Incomplete request.'};$offset+=$n}
   $status='200 OK';$type='application/json; charset=utf-8';$output=$null
   if($method -eq 'GET' -and ($path -eq '/' -or $path -eq '/ExamTrainer.html')){
    $bytes=[System.IO.File]::ReadAllBytes($htmlPath);$type='text/html; charset=utf-8'
   }elseif($method -eq 'GET' -and $path -eq '/api/voices'){
    $voices=@($synth.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { @{name=$_.VoiceInfo.Name;lang=$_.VoiceInfo.Culture.Name} })
    $output=@{token=$token;voices=$voices} | ConvertTo-Json -Depth 5 -Compress
   }elseif($method -eq 'GET' -and $path -eq '/api/status'){
    if($headers['x-examtrainer-token'] -ne $token){throw 'Unauthorized request.'}
    $output=@{id=$currentId;state=[string]$synth.State} | ConvertTo-Json -Compress
   }elseif($method -eq 'POST' -and @('/api/speak','/api/stop','/api/pause','/api/resume') -contains $path){
    if($headers['origin'] -ne $base -or $headers['x-examtrainer-token'] -ne $token -or $headers['content-type'] -notlike 'application/json*'){throw 'Unauthorized request.'}
    $body=[System.Text.Encoding]::UTF8.GetString($bodyBytes) | ConvertFrom-Json
    if($path -eq '/api/speak'){
     if(-not $body.id -or -not $body.text -or $body.text.Length -gt 30000){throw 'Invalid speech request.'}
     $synth.SpeakAsyncCancelAll()
     if($body.voice){$synth.SelectVoice([string]$body.voice)}else{$synth.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::NotSet)}
     $rate=[Math]::Round(([double]$body.rate-1)*10);$synth.Rate=[Math]::Max(-10,[Math]::Min(10,$rate))
     $currentId=[string]$body.id; $null=$synth.SpeakAsync([string]$body.text)
    }elseif([string]$body.id -eq $currentId){
     if($path -eq '/api/stop'){$synth.SpeakAsyncCancelAll();$currentId=''}
     elseif($path -eq '/api/pause' -and $synth.State -eq 'Speaking'){$synth.Pause()}
     elseif($path -eq '/api/resume' -and $synth.State -eq 'Paused'){$synth.Resume()}
    }
    $output='{"ok":true}'
   }else{$status='404 Not Found';$output='{"error":"Not found"}'}
   if($null -ne $output){$bytes=[System.Text.Encoding]::UTF8.GetBytes($output)}
   $response="HTTP/1.1 $status`r`nContent-Type: $type`r`nContent-Length: $($bytes.Length)`r`nConnection: close`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`nContent-Security-Policy: frame-ancestors 'none'`r`n`r`n"
   $head=[System.Text.Encoding]::ASCII.GetBytes($response);$stream.Write($head,0,$head.Length);$stream.Write($bytes,0,$bytes.Length);$stream.Flush()
  }catch{
   try{$b=[System.Text.Encoding]::UTF8.GetBytes('{"error":"Request failed"}');$h=[System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 400 Bad Request`r`nContent-Type: application/json`r`nContent-Length: $($b.Length)`r`nConnection: close`r`n`r`n");$stream.Write($h,0,$h.Length);$stream.Write($b,0,$b.Length)}catch{}
  }finally{$client.Close()}
 }
}finally{$synth.Dispose();$listener.Stop()}

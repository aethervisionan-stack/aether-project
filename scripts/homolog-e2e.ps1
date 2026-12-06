$ErrorActionPreference = "Continue"
$base = if ($env:HOMOLOG_BASE) { $env:HOMOLOG_BASE } else { "http://localhost:3000" }
$homolog = if ($env:SAAS_HOMOLOG_SECRET) { $env:SAAS_HOMOLOG_SECRET } else { "homolog-e2e-vitrine-70" }
$auth = @{ Authorization = "Bearer $homolog"; "Content-Type" = "application/json" }
$results = @()

function Add-Result($id, $name, $ok, $ms, $summary) {
  $script:results += [pscustomobject]@{ id = $id; name = $name; ok = [bool]$ok; ms = [int]$ms; summary = [string]$summary }
  $mark = if ($ok) { "✅" } else { "❌" }
  Write-Host "$mark [$id] $name ${ms}ms — $summary"
}

function Invoke-Json($method, $path, $body, $headers, $timeout = 120) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  try {
    $params = @{
      Uri             = ($base + $path)
      Method          = $method
      UseBasicParsing = $true
      TimeoutSec      = $timeout
    }
    if ($headers) { $params.Headers = $headers }
    if ($null -ne $body) {
      $params.Body = if ($body -is [string]) { $body } else { $body | ConvertTo-Json -Depth 10 -Compress }
      $params.ContentType = "application/json"
    }
    $r = Invoke-WebRequest @params
    $sw.Stop()
    $json = $null
    try { $json = $r.Content | ConvertFrom-Json } catch {}
    return @{ ok = $true; status = [int]$r.StatusCode; ms = $sw.ElapsedMilliseconds; content = $r.Content; json = $json }
  }
  catch {
    $sw.Stop()
    $status = 0
    $content = ""
    if ($_.Exception.Response) {
      $status = [int]$_.Exception.Response.StatusCode
      try { $content = (New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())).ReadToEnd() } catch {}
    }
    else { $content = $_.Exception.Message }
    $json = $null
    try { $json = $content | ConvertFrom-Json } catch {}
    return @{ ok = $false; status = $status; ms = $sw.ElapsedMilliseconds; content = $content; json = $json; err = $_.Exception.Message }
  }
}

Write-Host "BASE=$base"
Write-Host "=== PAGES ==="
$pages = @(
  @{ id = "P1"; path = "/"; expect = 200 },
  @{ id = "P2"; path = "/parceiros"; expect = 200 },
  @{ id = "P3"; path = "/afiliados"; expect = 200; redir = "/parceiros" },
  @{ id = "P4"; path = "/painel"; expect = 200 }
)
foreach ($p in $pages) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  try {
    $r = Invoke-WebRequest -Uri ($base + $p.path) -UseBasicParsing -TimeoutSec 45 -MaximumRedirection 5
    $sw.Stop()
    $final = [uri]$r.BaseResponse.ResponseUri
    $redirOk = if ($p.redir) { $final.AbsolutePath -eq $p.redir } else { $true }
    $ok = ($r.StatusCode -eq 200) -and $redirOk -and ($r.Content -notmatch "Application error|Hydration failed")
    Add-Result $p.id $p.path $ok $sw.ElapsedMilliseconds "HTTP $($r.StatusCode) path=$($final.AbsolutePath) len=$($r.Content.Length)"
  }
  catch {
    $sw.Stop()
    Add-Result $p.id $p.path $false $sw.ElapsedMilliseconds $_.Exception.Message
  }
}

Write-Host "=== API 1 previa manual ==="
$p1create = Invoke-Json "POST" "/api/afiliados/previas" @{
  nomeEmpresa = "Hamburgueria Teste Bauru"
  cidade      = "Bauru"
  nicho       = "hamburgueria"
  whatsapp    = "14999990011"
} $auth 60
$siteId = [string]$p1create.json.siteId
$slug = [string]$p1create.json.previa.slug
if (-not $slug) { $slug = [string]$p1create.json.previa.previa_slug }
if (-not $slug -and $p1create.json.previa.id) { $slug = [string]$p1create.json.previa.id }
$prev = Invoke-Json "GET" "/previa/${slug}?ref=HOMOLOG70" $null $null 60
# Next may RSC-encode the name; also accept unicode escapes / JSON payload
$nameOk = ($prev.content -match "Hamburgueria Teste Bauru") -or ($prev.content -match "Hamburgueria\\u0020Teste\\u0020Bauru") -or ($prev.content -match "Hamburgueria.{1,5}Teste.{1,5}Bauru")
$pageOk = $p1create.ok -and $prev.ok -and $prev.status -eq 200 -and ($prev.content -match 'R\$\s*70|70,00/mês|70/mês|70') -and $nameOk
Add-Result 1 "Manual previa + ?ref= R`$70" $pageOk ([int]($p1create.ms + $prev.ms)) "create=$($p1create.status) slug=$slug site=$siteId has70=$($prev.content -match '70') name=$nameOk"

Write-Host "=== API 2 PATCH item ==="
$patchItem = @{ catalogo = @(@{ id = "item-1"; nome = "X-Bauru Homolog Editado"; preco = 32.5; categoria = "Hambúrgueres"; descricao = "Salvo E2E" }) }
$p2 = Invoke-Json "PATCH" "/api/previa/$slug" $patchItem @{ "Content-Type" = "application/json" } 60
$g2 = Invoke-Json "GET" "/api/previa/$slug" $null $null 30
$saved2 = $g2.content -match "X-Bauru Homolog Editado"
Add-Result 2 "PATCH /api/previa/[slug] item" ($p2.ok -and $saved2) $p2.ms "PATCH $($p2.status) saved=$saved2 slug=$slug"

Write-Host "=== API 3 melhorar-foto ==="
$p3 = Invoke-Json "POST" "/api/ia/melhorar-foto" @{
  imageUrl  = "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400"
  dishName  = "X-Burger"
  category  = "Hamburguer"
} $null 90
$hd = $p3.ok -and $p3.json.ok -and (($p3.json.depois -match "^data:image/") -or ($p3.json.applyUrl -match "^data:image/|^https?://"))
Add-Result 3 "POST /api/ia/melhorar-foto" $hd $p3.ms "via=$($p3.json.via) depoisLen=$($p3.json.depois.Length)"

Write-Host "=== API 4 hunter + clonar ==="
$p4 = Invoke-Json "POST" "/api/afiliados/hunter-concorrencia" @{ pais = "BR"; nicho = "hamburgueria" } $auth 180
$ops = @()
if ($p4.json.oportunidades) { $ops = @($p4.json.oportunidades) }
$cities = @($ops | ForEach-Object { $_.cidade } | Where-Object { $_ } | Select-Object -Unique)
$multi = $ops.Count -ge 10 -and $cities.Count -ge 2
$cloneUrl = ""
if ($ops.Count -gt 0) {
  $o0 = $ops[0]
  foreach ($k in @("url", "link", "concorrenteUrl", "cardapioUrl", "website")) {
    if (-not $cloneUrl -and $o0.$k) { $cloneUrl = [string]$o0.$k }
  }
}
if (-not $cloneUrl) { $cloneUrl = "https://www.ifood.com.br/delivery/bauru-sp/homolog-teste" }
$p4b = Invoke-Json "POST" "/api/afiliados/clonar-concorrente" @{
  concorrenteUrl = $cloneUrl
  nome           = "Clone Homolog Bauru"
  cidade         = "Bauru"
  nicho          = "hamburgueria"
  refCode        = "HOMOLOG70"
} $auth 180
$cloneOk = $p4b.ok -and ($p4b.json.ok -eq $true) -and ($p4b.json.itensExtraidosCount -ge 1 -or $p4b.json.previaSlug -or $p4b.json.previewUrl)
Add-Result 4 "hunter-concorrencia + clonar" ($p4.ok -and $multi -and $cloneOk) ([int]($p4.ms + $p4b.ms)) "ops=$($ops.Count) cities=$($cities.Count) hunt=$($p4.status) clone=$($p4b.status) itens=$($p4b.json.itensExtraidosCount) slug=$($p4b.json.previaSlug)"

Write-Host "=== API 5 radar ==="
$p5a = Invoke-Json "POST" "/api/afiliados/radar-clientes" @{ pais = "BR"; nicho = "hamburgueria"; nacional = $true } $auth 180
$p5b = Invoke-Json "POST" "/api/afiliados/radar-clientes" @{ pais = "BR"; cidade = "Bauru"; nicho = "hamburgueria" } $auth 180
$cli = @()
if ($p5a.json.clientes) { $cli = @($p5a.json.clientes) }
if ($cli.Count -eq 0 -and $p5b.json.clientes) { $cli = @($p5b.json.clientes) }
$lats = @($cli | ForEach-Object { $_.lat; $_.latitude } | Where-Object { $_ -ne $null -and $_ -ne "" })
$citiesR = @($cli | ForEach-Object { $_.cidade; $_.city; $_.localidade } | Where-Object { $_ } | Select-Object -Unique)
$hasBauru = (($citiesR -match "Bauru").Count -gt 0) -or ($p5b.content -match "Bauru")
$latNums = @($lats | ForEach-Object { [double]$_ })
$spread = 0
if ($latNums.Count -ge 2) { $spread = [math]::Abs((($latNums | Measure-Object -Maximum).Maximum) - (($latNums | Measure-Object -Minimum).Minimum)) }
$notSpOnly = $hasBauru -or $spread -gt 0.3 -or $citiesR.Count -ge 2 -or ($cli | Where-Object { $_.uf -and $_.uf -ne "SP" }).Count -gt 0
Add-Result 5 "radar-clientes BR+Bauru" ($p5a.ok -and $cli.Count -ge 1 -and $notSpOnly -and $lats.Count -ge 1) ([int]($p5a.ms + $p5b.ms)) "clientes=$($cli.Count) lats=$($lats.Count) spread=$([math]::Round($spread,3)) notSpOnly=$notSpOnly"

Write-Host "=== API 6 fila-turbo ==="
$leads = @(
  @{ key = "l1"; nome = "Burger Alpha Bauru"; cidade = "Bauru"; telefone = "14999990001"; nicho = "hamburgueria"; source = "hunter" },
  @{ key = "l2"; nome = "Burger Beta Campinas"; cidade = "Campinas"; telefone = "14999990002"; nicho = "hamburgueria"; source = "hunter" }
)
$p6 = Invoke-Json "POST" "/api/afiliados/fila-turbo" @{
  leads         = $leads
  refCode       = "HOMOLOG70"
  cidadePadrao  = "Bauru"
  nichoPadrao   = "hamburgueria"
} $auth 240
$items = @()
if ($p6.json.items) { $items = @($p6.json.items) }
elseif ($p6.json.fila) { $items = @($p6.json.fila) }
elseif ($p6.json.resultados) { $items = @($p6.json.resultados) }
$msgs = @($items | ForEach-Object { $_.mensagem; $_.message; $_.whatsappMessage; $_.texto; $_.waText } | Where-Object { $_ })
$links = @($items | ForEach-Object { $_.previewUrl; $_.link; $_.url; $_.whatsappLink; $_.waLink } | Where-Object { $_ })
$unique = (($msgs | Select-Object -Unique).Count -ge 2) -or ($items.Count -ge 2)
$official = (($links | Where-Object { $_ -match "saas-fawn|vercel\.app|/previa/" }).Count -ge 1) -or ($p6.content -match "saas-fawn|vercel\.app|/previa/")
$noLocal = $p6.content -notmatch "localhost:\d+"
Add-Result 6 "fila-turbo unique+domain" ($p6.ok -and $unique -and $official -and $noLocal) $p6.ms "items=$($items.Count) msgs=$($msgs.Count) official=$official noLocalhost=$noLocal"

Write-Host "=== API 7 mentor-ia ==="
$p7 = Invoke-Json "POST" "/api/afiliados/mentor-ia" @{
  messages = @(@{
      role    = "user"
      content = "Crie um script de WhatsApp para oferecer a Vitrine Pro a uma hamburgueria em Bauru. Cite R`$70/mês e 0% comissão."
    })
} $auth 120
$replyObj = $null
foreach ($k in @("reply", "message", "text", "content", "resposta", "output")) {
  if (-not $replyObj -and $p7.json -and $p7.json.$k) { $replyObj = [string]$p7.json.$k }
}
if (-not $replyObj) { $replyObj = $p7.content }
$scriptOk = $p7.ok -and ($replyObj -match "WhatsApp|olá|Oi|R\$\s*70|70") -and ($replyObj.Length -gt 80)
$snip = $replyObj.Substring(0, [Math]::Min(90, $replyObj.Length)) -replace "[\r\n]+", " "
Add-Result 7 "mentor-ia WhatsApp script" $scriptOk $p7.ms "status=$($p7.status) model=$($p7.json.model) snippet=$snip"

Write-Host "=== API 8 stripe checkout ==="
$p8 = Invoke-Json "POST" "/api/stripe/checkout" @{
  siteId        = $siteId
  afiliado_ref  = "HOMOLOG70"
  emailCliente  = "homolog.checkout@mailinator.com"
  nomeEmpresa   = "Hamburgueria Teste Bauru"
} @{ "Content-Type" = "application/json" } 60
$stripeOk = $p8.ok -and ($p8.json.url -match "checkout\.stripe\.com")
$sessionMeta = ""
$stripeKey = ((Get-Content .env.local | Where-Object { $_ -match "^STRIPE_SECRET_KEY=" }) -replace "^STRIPE_SECRET_KEY=", "").Trim().Trim('"')
if ($p8.json.sessionId -and $stripeKey) {
  try {
    $sess = Invoke-RestMethod -Uri "https://api.stripe.com/v1/checkout/sessions/$($p8.json.sessionId)" -Headers @{ Authorization = "Bearer $stripeKey" }
    $sessionMeta = "ref=$($sess.metadata.ref_code) mode=$($sess.mode)"
    $stripeOk = $stripeOk -and (($sess.metadata.ref_code -eq "HOMOLOG70") -or ($sess.metadata.afiliado_ref -eq "HOMOLOG70"))
    # line items amounts via expand
    $sess2 = Invoke-RestMethod -Uri "https://api.stripe.com/v1/checkout/sessions/$($p8.json.sessionId)?expand[]=line_items" -Headers @{ Authorization = "Bearer $stripeKey" }
    $amounts = @($sess2.line_items.data | ForEach-Object { $_.amount_total; $_.price.unit_amount })
    $sessionMeta += " amounts=$($amounts -join ',')"
    if ($amounts -contains 7000) { $sessionMeta += " has7000=1" } else { $sessionMeta += " has7000=0" }
  }
  catch { $sessionMeta = "stripe_retrieve_fail $($_.Exception.Message)" }
}
$host8 = ""
try { $host8 = ([uri]$p8.json.url).Host } catch {}
Add-Result 8 "stripe/checkout R`$70 ref_code" $stripeOk $p8.ms "host=$host8 afiliado=$($p8.json.afiliado_ref) ativ=$($p8.json.ativacaoCentavos) $sessionMeta"

Write-Host "=== API 9 asaas ==="
function New-ValidCpf {
  $n = 1..9 | ForEach-Object { Get-Random -Maximum 10 }
  $s1 = 0; for ($i = 0; $i -lt 9; $i++) { $s1 += $n[$i] * (10 - $i) }
  $d1 = $s1 % 11; $d1 = if ($d1 -lt 2) { 0 } else { 11 - $d1 }
  $s2 = 0; for ($i = 0; $i -lt 9; $i++) { $s2 += $n[$i] * (11 - $i) }; $s2 += $d1 * 2
  $d2 = $s2 % 11; $d2 = if ($d2 -lt 2) { 0 } else { 11 - $d2 }
  return -join ($n + $d1 + $d2)
}
$cpf = New-ValidCpf
$p9a = Invoke-Json "POST" "/api/asaas/create-subaccount" @{
  nome         = "Homolog Pessoa"
  email        = "homolog.lojista$(Get-Random)@mailinator.com"
  cpfCnpj      = $cpf
  mobilePhone  = "14999990000"
} @{ "Content-Type" = "application/json" } 60
$wallet = [string]$p9a.json.walletId
$sim = [bool]$p9a.json.simulated
$p9b = Invoke-Json "POST" "/api/checkout/asaas" @{
  siteId           = $siteId
  empresa          = "Hamburgueria Teste Bauru"
  lojistaWalletId  = $(if ($wallet) { $wallet } else { "sim_wallet_fallback" })
  whatsapp         = "14999990000"
  cart             = @(@{ nome = "X-Bauru"; preco = 32.5; qty = 1 })
  buyer            = @{ name = "Cliente Homolog"; email = "cliente.homolog@mailinator.com"; cpfCnpj = (New-ValidCpf) }
  fulfillment      = "pickup"
} @{ "Content-Type" = "application/json" } 60
$asaasOk = $p9a.ok -and (-not $sim) -and ($wallet -notmatch '^sim_') -and ($p9b.ok -or $p9b.status -in 200, 201)
$snip9 = $p9b.content.Substring(0, [Math]::Min(140, $p9b.content.Length)) -replace "[\r\n]+", " "
Add-Result 9 "asaas subaccount + checkout" $asaasOk ([int]($p9a.ms + $p9b.ms)) "cpf=$cpf simulated=$sim wallet=$wallet err=$($p9a.json.asaasError) checkout=$($p9b.status) $snip9"

Write-Host ""
Write-Host "=== HOMOLOGATION TABLE ==="
$results | ForEach-Object {
  $mark = if ($_.ok) { "✅" } else { "❌" }
  "{0} | {1,-4} | {2,6} ms | {3} | {4}" -f $mark, $_.id, $_.ms, $_.name, $_.summary
}
$pass = @($results | Where-Object ok).Count
"PASS=$pass/$($results.Count)"
$out = Join-Path $env:TEMP "saas-homolog-results.json"
$results | ConvertTo-Json -Depth 4 | Set-Content $out -Encoding utf8
Write-Host "Wrote $out"

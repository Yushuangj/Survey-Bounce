# Run from repository root. Resume by skipping only fully written samples.
$ErrorActionPreference='Stop'
$env:RESUME='1'
$log='output/051/matrix.log'
function Invoke-SurveyBenchmark([string]$mode,[string]$sizes,[string[]]$cases){
    $env:RES=$sizes
    node benchmarks/run.mjs $mode @cases >> $log 2>&1
    if ($LASTEXITCODE -ne 0){throw "Failed $mode $sizes $cases"}
}
$env:WINDOWED='1'
Invoke-SurveyBenchmark 'accept' '720' @('mob100','arena','zone0')
$env:WINDOWED=''
Invoke-SurveyBenchmark 'soak' '720' @('tour')
Invoke-SurveyBenchmark 'matrix' '720,1080,auto' @()

param([switch]$MatrixOnly)
# Run from repository root. Resume by skipping only fully written samples.
$ErrorActionPreference='Stop'
$env:RESUME='1'
# Explicit restart clears the local one-shot pause left by a previous run.
if (Test-Path -LiteralPath 'output/052/pause-matrix'){Remove-Item -LiteralPath 'output/052/pause-matrix'}
$log='output/052/matrix.log'
function Invoke-SurveyBenchmark([string]$mode,[string]$sizes,[string[]]$cases){
    $env:RES=$sizes
    node benchmarks/run.mjs $mode @cases >> $log 2>&1
    if ($LASTEXITCODE -ne 0){throw "Failed $mode $sizes $cases"}
}
if (-not $MatrixOnly) {
$env:WINDOWED='1'
Invoke-SurveyBenchmark 'accept' '720' @('mob100','arena','zone0')
$env:WINDOWED=''
Invoke-SurveyBenchmark 'soak' '720' @('tour')
}
$env:WINDOWED=''
Invoke-SurveyBenchmark 'matrix' '720,1080,auto' @()

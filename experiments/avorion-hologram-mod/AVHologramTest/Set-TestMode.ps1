param([ValidateSet('Baseline','Glow','Opacity','Combined','Diagnostic')][string]$Mode = 'Combined')
$shaderPath = Join-Path $PSScriptRoot 'data/shaders/blocks/hologram.frag'
$modeValues = @{Baseline=0;Glow=1;Opacity=2;Combined=3;Diagnostic=4}
$source = [System.IO.File]::ReadAllText($shaderPath)
if ([regex]::Matches($source, '(?m)^#define AV_TEST_MODE [0-4]\r?$').Count -ne 1) { throw 'Expected one test-mode definition.' }
$source = [regex]::Replace($source, '(?m)^#define AV_TEST_MODE [0-4](\r?)$', ('#define AV_TEST_MODE ' + $modeValues[$Mode] + '$1'))
[System.IO.File]::WriteAllText($shaderPath, $source, [System.Text.UTF8Encoding]::new($false))
Write-Output "Hologram test mode: $Mode. Restart Avorion to reload the shader."

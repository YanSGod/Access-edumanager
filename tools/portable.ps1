$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/.."
& .\.venv\Scripts\python.exe -m PyInstaller --noconfirm --clean --onedir --name Zhixing --add-data "static:static" --add-data "schema.sql:." portable.py
if ($LASTEXITCODE) { throw "Build failed" }
Copy-Item LICENSE dist/Zhixing
Copy-Item tools/windows.txt dist/Zhixing/README.txt
Compress-Archive -Path dist/Zhixing -DestinationPath dist/Zhixing-Windows-x64.zip -Force
$digest = (Get-FileHash -LiteralPath dist/Zhixing-Windows-x64.zip -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath dist/SHA256SUMS.txt -Encoding Ascii -Value "$digest  Zhixing-Windows-x64.zip"

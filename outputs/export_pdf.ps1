$ErrorActionPreference = "Stop"
$docx = "C:\Users\agrim\OneDrive\Documents\DAA_Capstone\DAA_Capstone_Report_Agrima_Mishra.docx"
$pdf  = "C:\Users\agrim\OneDrive\Documents\DAA_Capstone\outputs\report_preview.pdf"
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$doc = $word.Documents.Open($docx, $false, $true)
$doc.ExportAsFixedFormat($pdf, 17)
Write-Output ("pages=" + $doc.ComputeStatistics(2))
$doc.Close($false)
$word.Quit()

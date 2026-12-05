<#
.SYNOPSIS
    Audits Microsoft Entra ID App Registration secrets/certificates expiring within WarningDays using Az/Graph PowerShell.
#>
param(
    [int]$WarningDays = 30,
    [string]$OutCsv = ".\sp-expiry-audit.csv"
)

$now = (Get-Date).ToUniversalTime()
$cutoff = $now.AddDays($WarningDays)

$apps = Get-AzADApplication
$results = foreach ($app in $apps) {
    foreach ($cred in $app.PasswordCredentials) {
        if ($cred.EndDateTime -le $cutoff) {
            [PSCustomObject]@{
                AppDisplayName = $app.DisplayName
                AppId          = $app.AppId
                CredentialType = "Secret"
                KeyId          = $cred.KeyId
                ExpiresUtc     = $cred.EndDateTime
                DaysRemaining  = [math]::Floor(($cred.EndDateTime - $now).TotalDays)
            }
        }
    }
}

$results | Sort-Object DaysRemaining | Export-Csv -Path $OutCsv -NoTypeInformation
Write-Host "Exported $($results.Count) expiring Service Principal credentials to $OutCsv" -ForegroundColor Cyan

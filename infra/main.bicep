@description('Location for Service Principal Expiry Notifier resources')
param location string = resourceGroup().location

@description('User-Assigned Managed Identity for Graph Application.Read.All permissions')
param identityName string = 'id-ado-sp-expiry-reader'

resource readerIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: identityName
  location: location
}

output identityPrincipalId string = readerIdentity.properties.principalId

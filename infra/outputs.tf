output "reader_identity_principal_id" {
  description = "Principal ID to grant Graph Application.Read.All permission."
  value       = azurerm_user_assigned_identity.reader.principal_id
}

output "key_vault_uri" {
  value = azurerm_key_vault.this.vault_uri
}

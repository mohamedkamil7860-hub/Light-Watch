output "resource_group_name" {
  value = data.azurerm_resource_group.existing.name
}

output "vm_name" {
  value = azurerm_linux_virtual_machine.lightwatch.name
}

output "vm_public_ip" {
  value = azurerm_public_ip.lightwatch.ip_address
}

output "vm_private_ip" {
  value = azurerm_network_interface.lightwatch.private_ip_address
}

output "vm_managed_identity_principal_id" {
  description = "LightWatch VM runtime managed identity principal ID"
  value       = data.azurerm_user_assigned_identity.lightwatch_runtime.principal_id
}

variable "location" {
  description = "Azure deployment region"
  type        = string
  default     = "centralindia"
}

variable "resource_group_name" {
  description = "LightWatch resource group name"
  type        = string
  default     = "RG-Birlasoft19"
}

variable "vm_size" {
  description = "Approved Azure VM size"
  type        = string
  default     = "Standard_B2ls_v2"
}

variable "admin_username" {
  description = "Ubuntu administrator username"
  type        = string
  default     = "lightwatchadmin"
}

variable "ssh_public_key" {
  description = "SSH public key contents"
  type        = string
  sensitive   = true
}

variable "allowed_ssh_ip" {
  description = "Trainer-approved SSH source CIDR"
  type        = string
}

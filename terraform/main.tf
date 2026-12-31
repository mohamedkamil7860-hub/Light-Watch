data "azurerm_user_assigned_identity" "lightwatch_runtime" {
  name                = "LightWatch-MK08"
  resource_group_name = var.resource_group_name
}
data "azurerm_resource_group" "existing" {
  name = var.resource_group_name
}

resource "azurerm_virtual_network" "lightwatch" {
  name                = "vnet-lightwatch"
  address_space       = ["10.20.0.0/16"]
  location            = data.azurerm_resource_group.existing.location
  resource_group_name = data.azurerm_resource_group.existing.name
}

resource "azurerm_subnet" "lightwatch" {
  name                 = "snet-lightwatch"
  resource_group_name  = data.azurerm_resource_group.existing.name
  virtual_network_name = azurerm_virtual_network.lightwatch.name
  address_prefixes     = ["10.20.1.0/24"]
}

resource "azurerm_network_security_group" "lightwatch" {
  name                = "nsg-lightwatch"
  location            = data.azurerm_resource_group.existing.location
  resource_group_name = data.azurerm_resource_group.existing.name

  security_rule {
    name                       = "AllowSSHFromApprovedIP"
    priority                   = 1000
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "22"
    source_address_prefix      = var.allowed_ssh_ip
    destination_address_prefix = "*"
  }
  security_rule {
    name                       = "Allow-HTTP-80"
    priority                   = 300
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "80"
    source_address_prefix      = "*"
    destination_address_prefix = "*"
  }
  security_rule {
    name                       = "Allow-HTTPS-443"
    priority                   = 310
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "443"
    source_address_prefix      = "*"
    destination_address_prefix = "*"
  }
}

resource "azurerm_public_ip" "lightwatch" {
  name                = "pip-lightwatch"
  location            = data.azurerm_resource_group.existing.location
  resource_group_name = data.azurerm_resource_group.existing.name
  allocation_method   = "Static"
  sku                 = "Standard"
}

resource "azurerm_network_interface" "lightwatch" {
  name                = "nic-lightwatch"
  location            = data.azurerm_resource_group.existing.location
  resource_group_name = data.azurerm_resource_group.existing.name

  ip_configuration {
    name                          = "internal"
    subnet_id                     = azurerm_subnet.lightwatch.id
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = azurerm_public_ip.lightwatch.id
  }
}

resource "azurerm_network_interface_security_group_association" "lightwatch" {
  network_interface_id      = azurerm_network_interface.lightwatch.id
  network_security_group_id = azurerm_network_security_group.lightwatch.id
}

resource "azurerm_linux_virtual_machine" "lightwatch" {
  name                = "vm-lightwatch"
  resource_group_name = data.azurerm_resource_group.existing.name
  location            = data.azurerm_resource_group.existing.location
  size                = var.vm_size
  admin_username      = var.admin_username

  custom_data = base64encode(file("${path.module}/cloud-init.yaml"))

  disable_password_authentication = true

  network_interface_ids = [
    azurerm_network_interface.lightwatch.id
  ]

  admin_ssh_key {
    username   = var.admin_username
    public_key = var.ssh_public_key
  }

  os_disk {
    name                 = "disk-lightwatch-os"
    caching              = "ReadWrite"
    storage_account_type = "Standard_LRS"
  }

  source_image_reference {
    publisher = "Canonical"
    offer     = "0001-com-ubuntu-server-jammy"
    sku       = "22_04-lts-gen2"
    version   = "latest"
  }

  identity {
    type = "UserAssigned"
    identity_ids = [
      data.azurerm_user_assigned_identity.lightwatch_runtime.id
    ]
  }

  tags = {
    Project     = "LightWatch"
    Environment = "Training"
    ManagedBy   = "Terraform"
  }
}

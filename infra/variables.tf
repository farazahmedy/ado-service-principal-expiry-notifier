variable "location" {
  description = "Azure region for Service Principal expiry scanner resources."
  type        = string
  default     = "eastus"
}

variable "environment" {
  description = "Deployment environment."
  type        = string
  default     = "prod"
}

variable "warning_days" {
  description = "Threshold in days before secret/certificate expiry triggers alerts."
  type        = number
  default     = 30
}

variable "container_image" {
  description = "Container image running the SP expiry scanner."
  type        = string
  default     = "mcr.microsoft.com/azuredocs/containerapps-helloworld:latest"
}

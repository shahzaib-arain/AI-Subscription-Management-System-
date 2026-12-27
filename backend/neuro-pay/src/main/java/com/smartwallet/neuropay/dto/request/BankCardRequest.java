package com.smartwallet.neuropay.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class BankCardRequest {
    @NotBlank(message = "Card brand is required")
    private String brand;

    @NotBlank(message = "Last 4 digits are required")
    @Pattern(regexp = "^\\d{4}$", message = "Last 4 must be exactly 4 digits")
    private String last4;

    @NotBlank(message = "Expiry month is required")
    @Pattern(regexp = "^(0[1-9]|1[0-2])$", message = "Expiry month must be 01-12")
    private String expiryMonth;

    @NotBlank(message = "Expiry year is required")
    @Pattern(regexp = "^\\d{2}$", message = "Expiry year must be 2 digits")
    private String expiryYear;

    @NotBlank(message = "Cardholder name is required")
    private String cardholderName;

    private String colorHex;
    private boolean defaultCard;
}

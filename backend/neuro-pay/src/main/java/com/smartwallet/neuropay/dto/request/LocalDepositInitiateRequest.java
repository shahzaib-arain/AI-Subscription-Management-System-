package com.smartwallet.neuropay.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class LocalDepositInitiateRequest {
    @NotBlank(message = "Provider code is required")
    private String providerCode;

    @NotBlank(message = "Account / mobile number is required")
    private String accountNumber;

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "1.00", message = "Minimum deposit is $1.00")
    private BigDecimal amount;

    private String cardholderName;
    private String expiryMonth;
    private String expiryYear;
    private String cvv;
    private boolean saveCard = true;
}

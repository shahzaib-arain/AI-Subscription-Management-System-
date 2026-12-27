package com.smartwallet.neuropay.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class StripeCheckoutRequest {
    @NotNull(message = "Amount is required")
    @DecimalMin(value = "1.00", message = "Minimum Stripe top-up is $1.00")
    private BigDecimal amount;

    private String successUrl;
    private String cancelUrl;
}

package com.smartwallet.neuropay.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class StripeVerifyRequest {
    @NotBlank(message = "Session ID is required")
    private String sessionId;
}

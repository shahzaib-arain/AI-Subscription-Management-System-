package com.smartwallet.neuropay.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class LocalDepositConfirmRequest {
    @NotNull(message = "Request ID is required")
    private Long requestId;

    @NotBlank(message = "OTP code is required")
    private String otp;
}

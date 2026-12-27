package com.smartwallet.neuropay.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class LocalDepositInitiateResponse {
    private Long requestId;
    private String providerName;
    private String maskedAccount;
    private String demoOtp;
}

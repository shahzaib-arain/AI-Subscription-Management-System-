package com.smartwallet.neuropay.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class StripeCheckoutResponse {
    private String sessionId;
    private String checkoutUrl;
}

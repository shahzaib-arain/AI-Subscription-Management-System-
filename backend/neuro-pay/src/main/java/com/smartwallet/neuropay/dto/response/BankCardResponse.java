package com.smartwallet.neuropay.dto.response;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class BankCardResponse {
    private Long id;
    private String brand;
    private String last4;
    private String expiryMonth;
    private String expiryYear;
    private String cardholderName;
    private boolean defaultCard;
    private String colorHex;
    private String providerCode;
    private String logoUrl;
    private LocalDateTime createdAt;
}

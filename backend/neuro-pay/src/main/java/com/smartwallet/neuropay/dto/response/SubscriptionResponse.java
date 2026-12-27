package com.smartwallet.neuropay.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class SubscriptionResponse {
    private Long id;
    private String merchantName;
    private String logoEmoji;
    private String logoUrl;
    private String websiteUrl;
    private BigDecimal amount;
    private String currency;
    private String billingCycle;
    private LocalDate nextPaymentDate;
    private LocalDateTime nextRenewalAt;
    private boolean autoRenew;
    private String renewalStatus;
    private String planName;
    private String usageLimits;
    private List<String> benefits;
    private String status;
    private String category;
}

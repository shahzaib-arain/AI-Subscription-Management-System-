package com.smartwallet.neuropay.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class PlanResponse {
    private Long id;
    private String merchantName;
    private String logoEmoji;
    private String logoUrl;
    private String websiteUrl;
    private String category;
    private String planName;
    private String description;
    private BigDecimal price;
    private BigDecimal pkrPrice;
    private String currency;
    private String billingCycle;
    private boolean popular;
    private String usageLimits;
    private List<String> benefits;
}

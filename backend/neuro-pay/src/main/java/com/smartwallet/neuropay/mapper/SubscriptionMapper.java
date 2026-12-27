package com.smartwallet.neuropay.mapper;

import com.smartwallet.neuropay.dto.response.SubscriptionResponse;
import com.smartwallet.neuropay.entity.Subscription;

import java.util.List;

/**
 * The one place a Subscription entity ever becomes a SubscriptionResponse —
 * used by SubscriptionServiceImpl (listing/lifecycle actions) and
 * MarketplaceServiceImpl (after a purchase), so both return identically
 * shaped subscriptions instead of keeping their own copies of this mapping.
 */
public final class SubscriptionMapper {

    private SubscriptionMapper() {
    }

    public static SubscriptionResponse toResponse(Subscription subscription) {
        var merchant = subscription.getMerchant();
        var plan = subscription.getPlan();
        var nextRenewalAt = subscription.getNextRenewalAt() != null
                ? subscription.getNextRenewalAt()
                : (subscription.getNextPaymentDate() != null ? subscription.getNextPaymentDate().atTime(9, 0) : null);

        return SubscriptionResponse.builder()
                .id(subscription.getId())
                .merchantName(merchant != null ? merchant.getName() : "Unknown")
                .logoEmoji(merchant != null ? merchant.getLogoEmoji() : null)
                .logoUrl(merchant != null ? merchant.getLogoUrl() : null)
                .websiteUrl(merchant != null ? merchant.getWebsiteUrl() : null)
                .amount(subscription.getAmount())
                .currency(subscription.getCurrency())
                .billingCycle(subscription.getBillingCycle().name())
                .nextPaymentDate(subscription.getNextPaymentDate())
                .nextRenewalAt(nextRenewalAt)
                .autoRenew(subscription.isAutoRenew())
                .renewalStatus(subscription.getRenewalStatus() != null ? subscription.getRenewalStatus() : "ACTIVE")
                .planName(plan != null ? plan.getName() : null)
                .usageLimits(plan != null ? plan.getUsageLimits() : null)
                .benefits(plan != null && plan.getBenefits() != null ? List.copyOf(plan.getBenefits()) : null)
                .status(subscription.getStatus().name())
                .category(subscription.getCategory())
                .build();
    }
}

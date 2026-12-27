package com.smartwallet.neuropay.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Central USD -> PKR conversion helper for the Pakistani market.
 */
public final class CurrencyUtil {

    public static final BigDecimal USD_TO_PKR = new BigDecimal("278.50");
    public static final String LOCAL_CURRENCY = "PKR";

    private CurrencyUtil() {
    }

    public static BigDecimal toPkr(BigDecimal usdAmount) {
        if (usdAmount == null) return BigDecimal.ZERO;
        return usdAmount.multiply(USD_TO_PKR).setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal toPkrIfUsd(BigDecimal amount, String currency) {
        if (amount == null) return BigDecimal.ZERO;
        if ("USD".equalsIgnoreCase(currency)) {
            return toPkr(amount);
        }
        return amount.setScale(2, RoundingMode.HALF_UP);
    }
}

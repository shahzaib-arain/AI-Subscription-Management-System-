package com.smartwallet.neuropay.controller;

import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.entity.Merchant;
import com.smartwallet.neuropay.entity.Subscription;
import com.smartwallet.neuropay.entity.Transaction;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.entity.VirtualCard;
import com.smartwallet.neuropay.entity.Wallet;
import com.smartwallet.neuropay.enums.SubscriptionStatus;
import com.smartwallet.neuropay.enums.TransactionSource;
import com.smartwallet.neuropay.repository.SubscriptionRepository;
import com.smartwallet.neuropay.repository.TransactionRepository;
import com.smartwallet.neuropay.repository.UserRepository;
import com.smartwallet.neuropay.repository.VirtualCardRepository;
import com.smartwallet.neuropay.repository.WalletRepository;
import com.smartwallet.neuropay.service.DetectionService;
import com.smartwallet.neuropay.service.MerchantService;
import com.smartwallet.neuropay.service.StripeService;
import com.smartwallet.neuropay.service.WalletService;
import com.smartwallet.neuropay.util.CurrencyUtil;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * Mock Payment Gateway endpoint (Figure 3.8):
 * Enforces NeuroPay Virtual Card, Wallet Freeze, and Subscription Pause/Block rules
 * before executing the Wallet + Stripe test-card charge and running live AI anomaly detection.
 */
@RestController
@RequestMapping("/gateway")
@RequiredArgsConstructor
public class GatewayController {

    private final UserRepository userRepository;
    private final VirtualCardRepository virtualCardRepository;
    private final WalletRepository walletRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final TransactionRepository transactionRepository;
    private final MerchantService merchantService;
    private final WalletService walletService;
    private final StripeService stripeService;
    private final DetectionService detectionService;

    @Data
    public static class GatewayChargeRequest {
        @NotBlank
        private String virtualCardNumber;
        @NotBlank
        private String merchantName;
        @NotNull
        @DecimalMin("1.00")
        private BigDecimal amount;
    }

    @PostMapping("/charge")
    @Transactional
    public ApiResponse<Map<String, Object>> processGatewayCharge(@RequestBody GatewayChargeRequest request) {
        String cardNum = request.getVirtualCardNumber().trim();
        User user = virtualCardRepository.findByCardNumberAndStatus(cardNum, "ACTIVE")
                .map(VirtualCard::getUser)
                .orElseGet(() -> userRepository.findByVirtualCardNumber(cardNum).orElse(null));
        if (user == null) {
            return ApiResponse.success("Payment declined: invalid virtual card.", Map.of(
                    "approved", false,
                    "reason", "INVALID_VIRTUAL_CARD"
            ));
        }

        Wallet wallet = walletRepository.findByUserId(user.getId()).orElse(null);
        if (wallet == null || wallet.isFrozen()) {
            return ApiResponse.success("Payment declined: virtual card / wallet is frozen.", Map.of(
                    "approved", false,
                    "reason", "WALLET_FROZEN"
            ));
        }

        Merchant merchant = merchantService.getOrCreate(request.getMerchantName().trim(), "💳", "Subscriptions");
        Subscription existingSub = subscriptionRepository
                .findByUserIdAndMerchantId(user.getId(), merchant.getId())
                .orElse(null);

        if (existingSub != null && (existingSub.getStatus() == SubscriptionStatus.PAUSED
                || existingSub.getStatus() == SubscriptionStatus.CANCELLED)) {
            return ApiResponse.success(
                    "Payment declined: subscription is " + existingSub.getStatus().name().toLowerCase() + ".",
                    Map.of(
                            "approved", false,
                            "reason", "SUBSCRIPTION_" + existingSub.getStatus().name(),
                            "merchantName", merchant.getName()
                    )
            );
        }

        String desc = merchant.getName() + " — Virtual Card Charge";
        walletService.charge(user, request.getAmount(), desc);
        stripeService.chargeSubscription(user, request.getAmount(), "NeuroPay Virtual Card: " + merchant.getName());

        Transaction savedTx = transactionRepository.save(Transaction.builder()
                .user(user)
                .merchant(merchant)
                .amount(request.getAmount())
                .currency(CurrencyUtil.LOCAL_CURRENCY)
                .description(desc + " (Wallet & Stripe)")
                .transactionDate(LocalDateTime.now())
                .source(TransactionSource.MANUAL)
                .build());

        detectionService.analyzeNewTransaction(user, savedTx);

        return ApiResponse.success("Payment approved via Virtual Card & Stripe.", Map.of(
                "approved", true,
                "reason", "APPROVED",
                "merchantName", merchant.getName(),
                "amount", request.getAmount(),
                "currency", CurrencyUtil.LOCAL_CURRENCY
        ));
    }
}

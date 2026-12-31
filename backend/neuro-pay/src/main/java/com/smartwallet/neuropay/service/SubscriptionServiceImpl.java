package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.SubscriptionResponse;
import com.smartwallet.neuropay.dto.response.TransactionResponse;
import com.smartwallet.neuropay.entity.Subscription;
import com.smartwallet.neuropay.entity.SubscriptionRenewalLog;
import com.smartwallet.neuropay.entity.Transaction;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.enums.SubscriptionStatus;
import com.smartwallet.neuropay.enums.TransactionSource;
import com.smartwallet.neuropay.exception.ResourceNotFoundException;
import com.smartwallet.neuropay.mapper.SubscriptionMapper;
import com.smartwallet.neuropay.repository.SubscriptionRenewalLogRepository;
import com.smartwallet.neuropay.repository.SubscriptionRepository;
import com.smartwallet.neuropay.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class SubscriptionServiceImpl implements SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;
    private final TransactionRepository transactionRepository;
    private final DetectionService detectionService;
    private final BudgetCapService budgetCapService;
    private final WalletService walletService;
    private final StripeService stripeService;
    private final SubscriptionRenewalLogRepository renewalLogRepository;

    @Override
    @Transactional
    public ApiResponse<List<SubscriptionResponse>> getUserSubscriptions(User user) {
        detectionService.ensureDataForUser(user);

        List<Subscription> subscriptions = subscriptionRepository.findByUserIdOrderByNextPaymentDateAsc(user.getId());
        budgetCapService.checkAndFlag(user, subscriptions);

        List<SubscriptionResponse> response = subscriptions.stream().map(SubscriptionMapper::toResponse).toList();
        return ApiResponse.success("Subscriptions retrieved successfully.", response);
    }

    @Override
    @Transactional
    public ApiResponse<SubscriptionResponse> pauseSubscription(User user, Long subscriptionId) {
        return updateStatus(user, subscriptionId, SubscriptionStatus.PAUSED, "Subscription paused.");
    }

    @Override
    @Transactional
    public ApiResponse<SubscriptionResponse> resumeSubscription(User user, Long subscriptionId) {
        return updateStatus(user, subscriptionId, SubscriptionStatus.ACTIVE, "Subscription resumed.");
    }

    @Override
    @Transactional
    public ApiResponse<SubscriptionResponse> cancelSubscription(User user, Long subscriptionId) {
        Subscription subscription = findOwnedSubscription(user, subscriptionId);
        subscription.setStatus(SubscriptionStatus.CANCELLED);
        subscription.setAutoRenew(false);
        subscription.setRenewalStatus("CANCEL_REQUESTED");
        subscription = subscriptionRepository.save(subscription);
        renewalLogRepository.save(SubscriptionRenewalLog.builder()
                .subscription(subscription)
                .eventType("CANCEL_REQUESTED")
                .amount(subscription.getAmount())
                .details("Cancelled by user before renewal.")
                .build());
        return ApiResponse.success("Subscription cancelled.", SubscriptionMapper.toResponse(subscription));
    }

    @Override
    @Transactional
    public ApiResponse<SubscriptionResponse> setAutoRenew(User user, Long subscriptionId, boolean enabled) {
        Subscription subscription = findOwnedSubscription(user, subscriptionId);
        subscription.setAutoRenew(enabled);
        subscription = subscriptionRepository.save(subscription);
        return ApiResponse.success(
                enabled ? "Automatic renewal enabled." : "Automatic renewal disabled.",
                SubscriptionMapper.toResponse(subscription));
    }

    @Override
    @Transactional
    public ApiResponse<SubscriptionResponse> renewSubscription(User user, Long subscriptionId) {
        Subscription subscription = findOwnedSubscription(user, subscriptionId);
        String merchantName = subscription.getMerchant() != null ? subscription.getMerchant().getName() : "Subscription";
        String planLabel = subscription.getPlan() != null ? subscription.getPlan().getName() : "Renewal";
        String desc = merchantName + " — " + planLabel + " (Manual Renewal)";

        walletService.charge(user, subscription.getAmount(), "Renewed " + desc);
        stripeService.chargeSubscription(user, subscription.getAmount(), "NeuroPay Renewal: " + desc);

        transactionRepository.save(Transaction.builder()
                .user(user)
                .merchant(subscription.getMerchant())
                .amount(subscription.getAmount())
                .currency(subscription.getCurrency())
                .description(desc)
                .transactionDate(LocalDateTime.now())
                .source(TransactionSource.MANUAL)
                .build());

        int days = subscription.getBillingCycle().lengthInDays();
        LocalDate baseDate = (subscription.getNextPaymentDate() != null && subscription.getNextPaymentDate().isAfter(LocalDate.now()))
                ? subscription.getNextPaymentDate()
                : LocalDate.now();
        subscription.setStatus(SubscriptionStatus.ACTIVE);
        subscription.setRenewalStatus("ACTIVE");
        subscription.setNextPaymentDate(baseDate.plusDays(days));
        subscription.setNextRenewalAt(baseDate.plusDays(days).atTime(9, 0));
        subscription.setReminder3dSentAt(null);
        subscription.setReminder1dSentAt(null);
        subscription = subscriptionRepository.save(subscription);

        renewalLogRepository.save(SubscriptionRenewalLog.builder()
                .subscription(subscription)
                .eventType("MANUAL_RENEWED")
                .amount(subscription.getAmount())
                .details("Manually renewed for " + days + " days.")
                .build());

        return ApiResponse.success("Subscription renewed successfully.", SubscriptionMapper.toResponse(subscription));
    }

    @Override
    @Transactional
    public ApiResponse<SubscriptionResponse> confirmRenewal(User user, Long subscriptionId) {
        Subscription subscription = findOwnedSubscription(user, subscriptionId);
        subscription.setRenewalStatus("CONFIRMED");
        subscription = subscriptionRepository.save(subscription);
        renewalLogRepository.save(SubscriptionRenewalLog.builder()
                .subscription(subscription)
                .eventType("CONFIRMED")
                .amount(subscription.getAmount())
                .details("User confirmed upcoming renewal.")
                .build());
        return ApiResponse.success("Upcoming renewal confirmed.", SubscriptionMapper.toResponse(subscription));
    }

    @Override
    public ApiResponse<List<TransactionResponse>> getSubscriptionHistory(User user, Long subscriptionId) {
        Subscription subscription = findOwnedSubscription(user, subscriptionId);
        if (subscription.getMerchant() == null) {
            return ApiResponse.success("Payment history retrieved successfully.", List.of());
        }

        List<TransactionResponse> history = transactionRepository
                .findByUserIdAndMerchantIdOrderByTransactionDateDesc(user.getId(), subscription.getMerchant().getId())
                .stream()
                .map(t -> TransactionResponse.builder()
                        .amount(t.getAmount())
                        .description(t.getDescription())
                        .transactionDate(t.getTransactionDate())
                        .build())
                .toList();

        return ApiResponse.success("Payment history retrieved successfully.", history);
    }

    @Override
    @Transactional
    public ApiResponse<Void> deleteSubscription(User user, Long subscriptionId) {
        Subscription subscription = findOwnedSubscription(user, subscriptionId);
        subscriptionRepository.delete(subscription);
        return ApiResponse.success("Subscription removed.", null);
    }

    // --- shared helpers — every status-changing action above routes through
    // these, so ownership checks and response mapping are each written once. ---

    private ApiResponse<SubscriptionResponse> updateStatus(User user, Long subscriptionId, SubscriptionStatus status, String message) {
        Subscription subscription = findOwnedSubscription(user, subscriptionId);
        subscription.setStatus(status);
        subscription = subscriptionRepository.save(subscription);
        return ApiResponse.success(message, SubscriptionMapper.toResponse(subscription));
    }

    private Subscription findOwnedSubscription(User user, Long subscriptionId) {
        Subscription subscription = subscriptionRepository.findById(subscriptionId)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found."));
        // 404 rather than 403 on a mismatch — don't reveal that a subscription
        // ID belongs to someone else.
        if (!subscription.getUser().getId().equals(user.getId())) {
            throw new ResourceNotFoundException("Subscription not found.");
        }
        return subscription;
    }
}

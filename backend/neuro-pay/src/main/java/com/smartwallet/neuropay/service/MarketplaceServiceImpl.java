package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.PlanResponse;
import com.smartwallet.neuropay.dto.response.SubscriptionResponse;
import com.smartwallet.neuropay.entity.Plan;
import com.smartwallet.neuropay.entity.Subscription;
import com.smartwallet.neuropay.entity.Transaction;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.enums.SubscriptionStatus;
import com.smartwallet.neuropay.enums.TransactionSource;
import com.smartwallet.neuropay.exception.ResourceNotFoundException;
import com.smartwallet.neuropay.mapper.SubscriptionMapper;
import com.smartwallet.neuropay.repository.PlanRepository;
import com.smartwallet.neuropay.repository.SubscriptionRepository;
import com.smartwallet.neuropay.repository.TransactionRepository;
import com.smartwallet.neuropay.util.CurrencyUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Slf4j
public class MarketplaceServiceImpl implements MarketplaceService {

    private final PlanRepository planRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final TransactionRepository transactionRepository;
    private final WalletService walletService;
    private final StripeService stripeService;
    private final DetectionService detectionService;

    public MarketplaceServiceImpl(
            PlanRepository planRepository,
            SubscriptionRepository subscriptionRepository,
            TransactionRepository transactionRepository,
            WalletService walletService,
            StripeService stripeService
    ) {
        this(planRepository, subscriptionRepository, transactionRepository, walletService, stripeService, null);
    }

    @Autowired
    public MarketplaceServiceImpl(
            PlanRepository planRepository,
            SubscriptionRepository subscriptionRepository,
            TransactionRepository transactionRepository,
            WalletService walletService,
            StripeService stripeService,
            DetectionService detectionService
    ) {
        this.planRepository = planRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.transactionRepository = transactionRepository;
        this.walletService = walletService;
        this.stripeService = stripeService;
        this.detectionService = detectionService;
    }

    @Override
    public ApiResponse<List<PlanResponse>> getPlans() {
        List<PlanResponse> plans = planRepository.findAll().stream()
                .map(this::toPlanResponse)
                .toList();
        return ApiResponse.success("Plans retrieved successfully.", plans);
    }

    @Override
    @Transactional
    public ApiResponse<SubscriptionResponse> subscribe(User user, Long planId, String paymentMethod) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Plan not found."));

        String description = plan.getMerchant().getName() + " — " + plan.getName();
        BigDecimal chargePkr = CurrencyUtil.toPkrIfUsd(plan.getPrice(), plan.getCurrency());
        walletService.charge(user, chargePkr, "Subscribed to " + description);
        stripeService.chargeSubscription(user, chargePkr, "NeuroPay Subscription: " + description);

        Transaction savedTx = transactionRepository.save(Transaction.builder()
                .user(user)
                .merchant(plan.getMerchant())
                .amount(chargePkr)
                .currency(CurrencyUtil.LOCAL_CURRENCY)
                .description(description + " (Wallet & Stripe)")
                .transactionDate(LocalDateTime.now())
                .source(TransactionSource.MANUAL)
                .build());
        if (detectionService != null) {
            detectionService.analyzeNewTransaction(user, savedTx);
        }

        Subscription subscription = subscriptionRepository
                .findByUserIdAndMerchantId(user.getId(), plan.getMerchant().getId())
                .orElseGet(() -> Subscription.builder().user(user).merchant(plan.getMerchant()).build());

        subscription.setPlan(plan);
        subscription.setAmount(chargePkr);
        subscription.setCurrency(CurrencyUtil.LOCAL_CURRENCY);
        subscription.setBillingCycle(plan.getBillingCycle());
        subscription.setStatus(SubscriptionStatus.ACTIVE);
        subscription.setCategory(plan.getMerchant().getCategory());
        subscription.setAutoRenew(true);
        subscription.setRenewalStatus("ACTIVE");
        subscription.setReminder3dSentAt(null);
        subscription.setReminder1dSentAt(null);
        subscription.setNextPaymentDate(LocalDate.now().plusDays(plan.getBillingCycle().lengthInDays()));
        subscription.setNextRenewalAt(LocalDateTime.now().plusDays(plan.getBillingCycle().lengthInDays()));
        subscription = subscriptionRepository.save(subscription);

        log.info("User {} subscribed to {} for {}", user.getEmail(), description, plan.getPrice());
        return ApiResponse.success("Subscribed successfully.", SubscriptionMapper.toResponse(subscription));
    }

    private PlanResponse toPlanResponse(Plan plan) {
        return PlanResponse.builder()
                .id(plan.getId())
                .merchantName(plan.getMerchant().getName())
                .logoEmoji(plan.getMerchant().getLogoEmoji())
                .logoUrl(plan.getMerchant().getLogoUrl())
                .websiteUrl(plan.getMerchant().getWebsiteUrl())
                .category(plan.getMerchant().getCategory())
                .planName(plan.getName())
                .description(plan.getDescription())
                .price(plan.getPrice())
                .pkrPrice(CurrencyUtil.toPkrIfUsd(plan.getPrice(), plan.getCurrency()))
                .currency(plan.getCurrency())
                .billingCycle(plan.getBillingCycle().name())
                .popular(plan.isPopular())
                .usageLimits(plan.getUsageLimits())
                .benefits(plan.getBenefits() != null ? List.copyOf(plan.getBenefits()) : List.of())
                .build();
    }
}

package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.entity.*;
import com.smartwallet.neuropay.enums.*;
import com.smartwallet.neuropay.repository.SubscriptionRepository;
import com.smartwallet.neuropay.repository.TransactionRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Rule-based recurring-payment and anomaly detection — deliberately no ML
 * here. Scans a user's transaction history once, groups it by merchant, and
 * turns repeating charges into Subscription rows plus Alert rows (created
 * and delivered via AlertPublisherService) for anything that looks like a
 * price hike, an unused subscription, or a one-off charge from a merchant
 * with no established pattern.
 */
@Service
@Slf4j
public class DetectionService {

    private static final BigDecimal PRICE_INCREASE_THRESHOLD = new BigDecimal("0.05"); // 5%
    private static final int UNUSED_AFTER_DAYS = 45;
    private static final int NEW_PATTERN_WITHIN_DAYS = 40;

    private final TransactionRepository transactionRepository;
    private final TransactionSeederService transactionSeederService;
    private final SubscriptionRepository subscriptionRepository;
    private final AlertPublisherService alertPublisherService;
    private final AiClientService aiClientService;

    public DetectionService(
            TransactionRepository transactionRepository,
            TransactionSeederService transactionSeederService,
            SubscriptionRepository subscriptionRepository,
            AlertPublisherService alertPublisherService
    ) {
        this(transactionRepository, transactionSeederService, subscriptionRepository, alertPublisherService, null);
    }

    @Autowired
    public DetectionService(
            TransactionRepository transactionRepository,
            TransactionSeederService transactionSeederService,
            SubscriptionRepository subscriptionRepository,
            AlertPublisherService alertPublisherService,
            AiClientService aiClientService
    ) {
        this.transactionRepository = transactionRepository;
        this.transactionSeederService = transactionSeederService;
        this.subscriptionRepository = subscriptionRepository;
        this.alertPublisherService = alertPublisherService;
        this.aiClientService = aiClientService;
    }

    /**
     * The one place data gets seeded and scanned — called lazily the first
     * time a user asks for their subscriptions or alerts. Safe to call
     * repeatedly: once transactions exist for a user, this is a no-op, so it
     * never produces duplicate subscriptions or alerts.
     */
    @Transactional
    public void ensureDataForUser(User user) {
        if (!transactionRepository.findByUserIdOrderByTransactionDateDesc(user.getId()).isEmpty()) {
            return;
        }
        transactionSeederService.seedTransactionsForUser(user);
        runDetection(user);
    }

    private void runDetection(User user) {
        List<Transaction> transactions = transactionRepository.findByUserIdOrderByTransactionDateDesc(user.getId());
        LocalDateTime now = LocalDateTime.now();

        Map<Long, List<Transaction>> byMerchant = transactions.stream()
                .filter(t -> t.getMerchant() != null)
                .collect(Collectors.groupingBy(t -> t.getMerchant().getId()));

        for (List<Transaction> group : byMerchant.values()) {
            // findByUserIdOrderByTransactionDateDesc already sorted these — index 0 is newest.
            if (group.size() == 1) {
                flagUnrecognizedOneOff(user, group.get(0));
            } else {
                registerRecurringPattern(user, group, now);
            }
        }

        log.info("Detection run complete for user {}: {} merchant group(s) scanned", user.getEmail(), byMerchant.size());
    }

    private void registerRecurringPattern(User user, List<Transaction> group, LocalDateTime now) {
        Merchant merchant = group.get(0).getMerchant();
        Transaction latest = group.get(0);
        Transaction previous = group.get(1);
        Transaction earliest = group.get(group.size() - 1);

        BillingCycle cycle = inferCycle(group);
        LocalDate nextPaymentDate = latest.getTransactionDate().toLocalDate().plusDays(cycle.lengthInDays());
        boolean priceIncreased = isSignificantIncrease(previous.getAmount(), latest.getAmount());

        Subscription subscription = subscriptionRepository.save(Subscription.builder()
                .user(user)
                .merchant(merchant)
                .amount(com.smartwallet.neuropay.util.CurrencyUtil.toPkrIfUsd(latest.getAmount(), latest.getCurrency()))
                .currency(com.smartwallet.neuropay.util.CurrencyUtil.LOCAL_CURRENCY)
                .billingCycle(cycle)
                .nextPaymentDate(nextPaymentDate)
                .status(priceIncreased ? SubscriptionStatus.FLAGGED : SubscriptionStatus.ACTIVE)
                .category(merchant.getCategory())
                .build());

        if (priceIncreased) {
            createPriceIncreaseAlert(user, subscription, merchant, previous.getAmount(), latest.getAmount());
        }

        if (Duration.between(earliest.getTransactionDate(), now).toDays() <= NEW_PATTERN_WITHIN_DAYS) {
            alertPublisherService.publish(user, subscription, AlertType.NEW_DETECTED, AlertSeverity.LOW,
                    "New subscription detected",
                    String.format("AI detected a new recurring charge from %s ($%s/%s).",
                            merchant.getName(), latest.getAmount(), cycle.name().toLowerCase()));
        }

        long daysSinceLastCharge = Duration.between(latest.getTransactionDate(), now).toDays();
        if (!priceIncreased && daysSinceLastCharge > UNUSED_AFTER_DAYS) {
            alertPublisherService.publish(user, subscription, AlertType.UNUSED, AlertSeverity.MEDIUM,
                    "Unused subscription",
                    String.format("You haven't been charged for %s in %d days. Consider pausing to save $%s/mo.",
                            merchant.getName(), daysSinceLastCharge, latest.getAmount()));
        }
    }

    private void flagUnrecognizedOneOff(User user, Transaction transaction) {
        String merchantName = transaction.getMerchant() != null ? transaction.getMerchant().getName() : "Unknown";
        alertPublisherService.publish(user, null, AlertType.FRAUD, AlertSeverity.HIGH,
                "Suspicious charge detected",
                String.format("An unrecognized merchant '%s' charged $%s — you don't have an existing subscription with this biller.",
                        merchantName, transaction.getAmount()));
    }

    private void createPriceIncreaseAlert(User user, Subscription subscription, Merchant merchant,
                                           BigDecimal previousAmount, BigDecimal latestAmount) {
        BigDecimal percent = latestAmount.subtract(previousAmount)
                .divide(previousAmount, 3, RoundingMode.HALF_UP)
                .multiply(new BigDecimal("100"));
        alertPublisherService.publish(user, subscription, AlertType.PRICE_INCREASE, AlertSeverity.HIGH,
                "Price increase detected",
                String.format("%s increased from $%s to $%s/mo — a %s%% hike.",
                        merchant.getName(), previousAmount, latestAmount, percent.setScale(0, RoundingMode.HALF_UP)));
    }

    // Package-private (not private) so DetectionServiceTest can exercise the
    // rule thresholds directly instead of only through the full pipeline.
    boolean isSignificantIncrease(BigDecimal previousAmount, BigDecimal latestAmount) {
        if (latestAmount.compareTo(previousAmount) <= 0) return false;
        BigDecimal ratio = latestAmount.subtract(previousAmount).divide(previousAmount, 4, RoundingMode.HALF_UP);
        return ratio.compareTo(PRICE_INCREASE_THRESHOLD) >= 0;
    }

    /**
     * Incremental live scan called whenever a new charge/transaction lands.
     * Delegates to the Python Isolation Forest service when available, and falls
     * back to the deterministic Java threshold engine when offline.
     */
    @Transactional
    public void analyzeNewTransaction(User user, Transaction transaction) {
        if (transaction == null || transaction.getMerchant() == null) {
            return;
        }
        Merchant merchant = transaction.getMerchant();
        List<Transaction> history = transactionRepository
                .findByUserIdAndMerchantIdOrderByTransactionDateDesc(user.getId(), merchant.getId());
        List<BigDecimal> baseline = history.stream()
                .filter(t -> !t.getId().equals(transaction.getId()))
                .map(Transaction::getAmount)
                .toList();

        Subscription sub = subscriptionRepository.findByUserIdAndMerchantId(user.getId(), merchant.getId()).orElse(null);
        if (baseline.isEmpty() && sub == null) {
            flagUnrecognizedOneOff(user, transaction);
            return;
        }

        long daysSinceLast = history.size() > 1
                ? Math.max(1, Duration.between(history.get(1).getTransactionDate(), transaction.getTransactionDate()).toDays())
                : 30;
        int expectedDays = sub != null ? sub.getBillingCycle().lengthInDays() : 30;

        boolean anomaly = false;
        boolean priceHike = false;

        if (aiClientService != null) {
            var aiOpt = aiClientService.scoreTransaction(transaction.getAmount(), baseline, daysSinceLast, expectedDays);
            if (aiOpt.isPresent()) {
                anomaly = aiOpt.get().isAnomaly();
                priceHike = aiOpt.get().isPriceIncrease();
            }
        }

        if (!anomaly && !priceHike && !baseline.isEmpty()) {
            BigDecimal prev = baseline.get(0);
            priceHike = isSignificantIncrease(prev, transaction.getAmount());
            anomaly = transaction.getAmount().compareTo(prev.multiply(new BigDecimal("1.50"))) >= 0;
        }

        if (priceHike && !baseline.isEmpty()) {
            if (sub != null) {
                sub.setStatus(SubscriptionStatus.FLAGGED);
                subscriptionRepository.save(sub);
            }
            createPriceIncreaseAlert(user, sub, merchant, baseline.get(0), transaction.getAmount());
        } else if (anomaly) {
            if (sub != null) {
                sub.setStatus(SubscriptionStatus.FLAGGED);
                subscriptionRepository.save(sub);
            }
            alertPublisherService.publish(user, sub, AlertType.FRAUD, AlertSeverity.HIGH,
                    "Anomalous charge detected",
                    String.format("Unusual charge of %s %s from %s was flagged by AI anomaly detection.",
                            transaction.getCurrency(), transaction.getAmount(), merchant.getName()));
        }
    }

    BillingCycle inferCycle(List<Transaction> group) {
        long totalDays = 0;
        int gaps = 0;
        for (int i = 0; i < group.size() - 1; i++) {
            totalDays += Duration.between(group.get(i + 1).getTransactionDate(), group.get(i).getTransactionDate()).toDays();
            gaps++;
        }
        long avgDays = gaps > 0 ? totalDays / gaps : 30;
        if (avgDays <= 14) return BillingCycle.WEEKLY;
        if (avgDays <= 200) return BillingCycle.MONTHLY;
        return BillingCycle.YEARLY;
    }
}

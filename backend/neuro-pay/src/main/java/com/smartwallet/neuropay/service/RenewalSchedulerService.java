package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.entity.*;
import com.smartwallet.neuropay.enums.AlertSeverity;
import com.smartwallet.neuropay.enums.AlertType;
import com.smartwallet.neuropay.enums.SubscriptionStatus;
import com.smartwallet.neuropay.enums.TransactionSource;
import com.smartwallet.neuropay.repository.AlertRepository;
import com.smartwallet.neuropay.repository.SubscriptionRenewalLogRepository;
import com.smartwallet.neuropay.repository.SubscriptionRepository;
import com.smartwallet.neuropay.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Automated billing-cycle scheduler:
 * - Sends 3-day and 1-day pre-renewal alerts + push notifications with expected
 *   charge and renewal date so users can confirm or cancel before charging.
 * - Processes due renewals according to each subscription's BillingCycle and
 *   autoRenew setting.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RenewalSchedulerService {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("MMM dd, yyyy");

    private final SubscriptionRepository subscriptionRepository;
    private final AlertRepository alertRepository;
    private final SubscriptionRenewalLogRepository renewalLogRepository;
    private final TransactionRepository transactionRepository;
    private final WalletService walletService;
    private final StripeService stripeService;
    private final PushNotificationService pushNotificationService;
    private final DetectionService detectionService;

    @Scheduled(initialDelay = 15000, fixedDelay = 3600000)
    @Transactional
    public void processRenewalsAndReminders() {
        List<Subscription> activeSubs = subscriptionRepository.findByStatus(SubscriptionStatus.ACTIVE);
        LocalDate today = LocalDate.now();
        LocalDateTime now = LocalDateTime.now();

        for (Subscription sub : activeSubs) {
            if (sub.getNextPaymentDate() == null) {
                continue;
            }
            if (sub.getNextRenewalAt() == null) {
                sub.setNextRenewalAt(sub.getNextPaymentDate().atTime(9, 0));
            }

            long daysLeft = ChronoUnit.DAYS.between(today, sub.getNextPaymentDate());
            String merchantName = sub.getMerchant() != null ? sub.getMerchant().getName() : "Subscription";
            String formattedDate = sub.getNextPaymentDate().format(DATE_FMT);

            // 1. 3-day pre-renewal reminder
            if (daysLeft <= 3 && daysLeft > 1 && sub.getReminder3dSentAt() == null) {
                sendReminder(sub, merchantName, formattedDate, 3, AlertSeverity.LOW, "REMINDER_3D");
                sub.setReminder3dSentAt(now);
                subscriptionRepository.save(sub);
            }

            // 2. 1-day pre-renewal reminder
            if (daysLeft <= 1 && daysLeft >= 0 && sub.getReminder1dSentAt() == null) {
                sendReminder(sub, merchantName, formattedDate, 1, AlertSeverity.MEDIUM, "REMINDER_1D");
                sub.setReminder1dSentAt(now);
                subscriptionRepository.save(sub);
            }

            // 3. Process due renewal
            if (!sub.getNextRenewalAt().isAfter(now)) {
                handleDueSubscription(sub, merchantName);
            }
        }
    }

    private void sendReminder(
            Subscription sub,
            String merchantName,
            String formattedDate,
            int daysBefore,
            AlertSeverity severity,
            String logEvent
    ) {
        String title = String.format("%s renews in %d day%s — $%.2f",
                merchantName, daysBefore, daysBefore == 1 ? "" : "s", sub.getAmount());
        String description = String.format(
                "Upcoming %s charge of $%.2f on %s. Confirm to continue or cancel before payment is processed.",
                sub.getBillingCycle().name().toLowerCase(), sub.getAmount(), formattedDate);

        alertRepository.save(Alert.builder()
                .user(sub.getUser())
                .subscription(sub)
                .type(AlertType.RENEWAL_REMINDER)
                .title(title)
                .description(description)
                .severity(severity)
                .read(false)
                .resolved(false)
                .build());

        renewalLogRepository.save(SubscriptionRenewalLog.builder()
                .subscription(sub)
                .eventType(logEvent)
                .amount(sub.getAmount())
                .details(description)
                .build());

        pushNotificationService.notifyUser(sub.getUser(), title, description);
    }

    private void handleDueSubscription(Subscription sub, String merchantName) {
        if ("CANCEL_REQUESTED".equalsIgnoreCase(sub.getRenewalStatus())) {
            sub.setStatus(SubscriptionStatus.CANCELLED);
            sub.setAutoRenew(false);
            subscriptionRepository.save(sub);
            return;
        }

        if (!sub.isAutoRenew()) {
            sub.setStatus(SubscriptionStatus.PAUSED);
            subscriptionRepository.save(sub);
            renewalLogRepository.save(SubscriptionRenewalLog.builder()
                    .subscription(sub)
                    .eventType("PAUSED_MANUAL")
                    .amount(sub.getAmount())
                    .details("Auto-renew is off; paused until user renews manually.")
                    .build());
            pushNotificationService.notifyUser(
                    sub.getUser(),
                    merchantName + " paused — Manual renewal needed",
                    String.format("Auto-renew is off. Tap Renew Now to pay $%.2f and keep %s active.", sub.getAmount(), merchantName));
            return;
        }

        try {
            String desc = merchantName + " — Auto-Renewal (" + sub.getBillingCycle().name() + ")";
            walletService.charge(sub.getUser(), sub.getAmount(), desc);
            stripeService.chargeSubscription(sub.getUser(), sub.getAmount(), "NeuroPay Auto-Renewal: " + merchantName);

            Transaction savedTx = transactionRepository.save(Transaction.builder()
                    .user(sub.getUser())
                    .merchant(sub.getMerchant())
                    .amount(sub.getAmount())
                    .currency(sub.getCurrency())
                    .description(desc)
                    .transactionDate(LocalDateTime.now())
                    .source(TransactionSource.MANUAL)
                    .build());
            detectionService.analyzeNewTransaction(sub.getUser(), savedTx);

            int days = sub.getBillingCycle().lengthInDays();
            LocalDate nextDate = LocalDate.now().plusDays(days);
            sub.setNextPaymentDate(nextDate);
            sub.setNextRenewalAt(nextDate.atTime(9, 0));
            sub.setRenewalStatus("ACTIVE");
            sub.setReminder3dSentAt(null);
            sub.setReminder1dSentAt(null);
            subscriptionRepository.save(sub);

            renewalLogRepository.save(SubscriptionRenewalLog.builder()
                    .subscription(sub)
                    .eventType("AUTO_RENEWED")
                    .amount(sub.getAmount())
                    .details("Auto-renewed for " + days + " days.")
                    .build());
        } catch (Exception e) {
            log.warn("Auto-renewal failed for subscription {}: {}", sub.getId(), e.getMessage());
            sub.setStatus(SubscriptionStatus.PAUSED);
            subscriptionRepository.save(sub);
        }
    }
}

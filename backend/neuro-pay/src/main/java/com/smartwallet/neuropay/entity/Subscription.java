package com.smartwallet.neuropay.entity;

import com.smartwallet.neuropay.enums.BillingCycle;
import com.smartwallet.neuropay.enums.SubscriptionStatus;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "subscriptions")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Subscription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "merchant_id")
    private Merchant merchant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "plan_id")
    private Plan plan;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 3)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "varchar(30)")
    private BillingCycle billingCycle;

    private LocalDate nextPaymentDate;

    private LocalDateTime nextRenewalAt;

    @Column(nullable = false, columnDefinition = "boolean not null default true")
    @Builder.Default
    private boolean autoRenew = true;

    @Column(length = 30, columnDefinition = "varchar(30) default 'ACTIVE'")
    @Builder.Default
    private String renewalStatus = "ACTIVE";

    private LocalDateTime reminder3dSentAt;
    private LocalDateTime reminder1dSentAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "varchar(30)")
    private SubscriptionStatus status;

    private String category;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
        if (status == null) {
            status = SubscriptionStatus.ACTIVE;
        }
        if (nextRenewalAt == null && nextPaymentDate != null) {
            nextRenewalAt = nextPaymentDate.atTime(9, 0);
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}

package com.smartwallet.neuropay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "local_deposit_requests")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LocalDepositRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 40)
    private String providerCode;

    @Column(nullable = false, length = 80)
    private String providerName;

    @Column(nullable = false, length = 30)
    private String accountNumber; // Masked last4 (never raw PAN)

    @Column(length = 64)
    private String cardFingerprint; // SHA-256 hash

    private String cardholderName;

    @Column(length = 2)
    private String expiryMonth;

    @Column(length = 2)
    private String expiryYear;

    @Column(nullable = false, columnDefinition = "boolean not null default false")
    @Builder.Default
    private boolean saveCard = false;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 6)
    private String otpCode;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "PENDING"; // PENDING, COMPLETED, EXPIRED

    private String externalRef;

    private LocalDateTime expiresAt;
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (expiresAt == null) {
            expiresAt = createdAt.plusMinutes(5);
        }
    }
}

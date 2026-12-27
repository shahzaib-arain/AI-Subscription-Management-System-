package com.smartwallet.neuropay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "bank_cards")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BankCard {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 30)
    private String brand;

    @Column(nullable = false, length = 4)
    private String last4;

    @Column(nullable = false, length = 2)
    private String expiryMonth;

    @Column(nullable = false, length = 2)
    private String expiryYear;

    @Column(nullable = false)
    private String cardholderName;

    @Column(nullable = false)
    @Builder.Default
    private boolean defaultCard = false;

    @Column(length = 16)
    @Builder.Default
    private String colorHex = "#4e83ff";

    @Column(length = 40)
    private String providerCode;

    private String logoUrl;

    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}

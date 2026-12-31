package com.smartwallet.neuropay.entity;

import com.smartwallet.neuropay.security.AesAttributeConverter;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "virtual_cards")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VirtualCard {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bank_card_id")
    private BankCard bankCard;

    @Convert(converter = AesAttributeConverter.class)
    @Column(name = "card_number", nullable = false, unique = true, length = 255)
    private String cardNumber;

    @Column(nullable = false, length = 30)
    private String maskedNumber;

    @Column(nullable = false, length = 4)
    private String last4;

    @Column(nullable = false, length = 2)
    private String expiryMonth;

    @Column(nullable = false, length = 2)
    private String expiryYear;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "ACTIVE"; // ACTIVE, FROZEN, REVOKED

    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (status == null) {
            status = "ACTIVE";
        }
    }
}

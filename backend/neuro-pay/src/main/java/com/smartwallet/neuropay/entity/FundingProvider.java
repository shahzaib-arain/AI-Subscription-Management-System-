package com.smartwallet.neuropay.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "funding_providers")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FundingProvider {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String code; // e.g. JAZZCASH, EASYPAISA, HBL, UBL

    @Column(nullable = false, length = 80)
    private String name;

    @Column(nullable = false, length = 20)
    private String providerType; // BANK or WALLET

    @Column(nullable = false, length = 10)
    @Builder.Default
    private String country = "PK";

    @Column(nullable = false)
    private String websiteUrl;

    @Column(nullable = false)
    private String logoUrl;

    @Column(length = 16)
    private String colorHex;
}

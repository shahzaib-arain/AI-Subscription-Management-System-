package com.smartwallet.neuropay.entity;

import com.smartwallet.neuropay.enums.Role;
import com.smartwallet.neuropay.security.AesAttributeConverter;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

@Entity
@Table(name = "users")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class User implements UserDetails {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String fullName;

    @Column(unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String phoneNumber;

    @Convert(converter = AesAttributeConverter.class)
    @Column(unique = true, nullable = false, length = 255)
    private String virtualCardNumber; // Format: XXXX-XXXX-XXXX-XXXX (AES-256 encrypted at rest)

    @Convert(converter = AesAttributeConverter.class)
    @Column(unique = true, length = 255)
    private String cnicNumber; // 13-digit Pakistani CNIC (XXXXX-XXXXXXX-X)

    @Column(columnDefinition = "text")
    private String cnicFrontImage;

    @Column(columnDefinition = "text")
    private String cnicBackImage;

    @Column(columnDefinition = "text")
    private String selfieImage;

    @Column(length = 500)
    private String address;

    private LocalDate dateOfBirth;

    @Column(unique = true, length = 100)
    private String neuroPayId;

    private String mpinHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "varchar(30)")
    private Role role;

    @Column(nullable = false)
    private boolean enabled;

    @Column(nullable = false)
    private boolean accountNonLocked;

    /** Optional self-set monthly spend threshold; null means no cap configured. */
    @Column(precision = 19, scale = 2)
    private BigDecimal budgetCap;

    /** Expo push token for this device; null until the app registers one. */
    private String pushToken;

    /** Stripe Customer & attached test PaymentMethod IDs for direct card charges. */
    private String stripeCustomerId;
    private String stripePaymentMethodId;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
        enabled = true;
        accountNonLocked = true;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    // --- UserDetails overrides ---

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    @Override
    public String getUsername() {
        return (email != null && !email.isBlank()) ? email : phoneNumber;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return accountNonLocked;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }
}
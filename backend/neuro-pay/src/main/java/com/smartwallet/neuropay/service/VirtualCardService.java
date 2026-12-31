package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.entity.BankCard;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.entity.VirtualCard;
import com.smartwallet.neuropay.repository.UserRepository;
import com.smartwallet.neuropay.repository.VirtualCardRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class VirtualCardService {

    private final UserRepository userRepository;
    private final VirtualCardRepository virtualCardRepository;
    private static final SecureRandom RANDOM = new SecureRandom();

    /**
     * Generates a unique 16-digit virtual card number in format: XXXX-XXXX-XXXX-XXXX
     * Guaranteed unique across both users and virtual_cards tables.
     */
    public String generateUniqueVirtualCardNumber() {
        String cardNumber;
        do {
            cardNumber = generateCardNumber();
        } while (userRepository.existsByVirtualCardNumber(cardNumber)
                || virtualCardRepository.existsByCardNumber(cardNumber));
        return cardNumber;
    }

    /**
     * Revokes any prior ACTIVE virtual cards for the user, issues a new VirtualCard
     * row in `virtual_cards` (AES-256 encrypted at rest), and keeps User.virtualCardNumber synced.
     */
    @Transactional
    public VirtualCard issueVirtualCardForUser(User user, BankCard bankCard) {
        String cardNumber = generateUniqueVirtualCardNumber();
        return saveVirtualCard(user, bankCard, cardNumber);
    }

    @Transactional
    public VirtualCard saveVirtualCard(User user, BankCard bankCard, String cardNumber) {
        List<VirtualCard> existing = virtualCardRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        for (VirtualCard vc : existing) {
            if ("ACTIVE".equalsIgnoreCase(vc.getStatus())) {
                vc.setStatus("REVOKED");
                virtualCardRepository.save(vc);
            }
        }

        String digitsOnly = cardNumber.replaceAll("\\D", "");
        String last4 = digitsOnly.length() >= 4 ? digitsOnly.substring(digitsOnly.length() - 4) : "0000";
        LocalDate exp = LocalDate.now().plusYears(5);

        VirtualCard virtualCard = VirtualCard.builder()
                .user(user)
                .bankCard(bankCard)
                .cardNumber(cardNumber)
                .maskedNumber("•••• •••• •••• " + last4)
                .last4(last4)
                .expiryMonth(String.format("%02d", exp.getMonthValue()))
                .expiryYear(String.valueOf(exp.getYear() % 100))
                .status("ACTIVE")
                .build();

        virtualCard = virtualCardRepository.save(virtualCard);
        user.setVirtualCardNumber(cardNumber);
        userRepository.save(user);
        return virtualCard;
    }

    private String generateCardNumber() {
        StringBuilder sb = new StringBuilder();
        for (int group = 0; group < 4; group++) {
            for (int digit = 0; digit < 4; digit++) {
                sb.append(RANDOM.nextInt(10));
            }
            if (group < 3) sb.append("-");
        }
        return sb.toString();
    }
}

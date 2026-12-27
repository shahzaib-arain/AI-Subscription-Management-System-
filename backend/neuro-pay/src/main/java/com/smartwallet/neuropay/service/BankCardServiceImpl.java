package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.dto.request.BankCardRequest;
import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.BankCardResponse;
import com.smartwallet.neuropay.entity.BankCard;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.exception.ResourceNotFoundException;
import com.smartwallet.neuropay.repository.BankCardRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class BankCardServiceImpl implements BankCardService {

    private final BankCardRepository bankCardRepository;

    @Override
    public ApiResponse<List<BankCardResponse>> getCards(User user) {
        List<BankCardResponse> cards = bankCardRepository
                .findByUserIdOrderByDefaultCardDescCreatedAtDesc(user.getId())
                .stream()
                .map(this::toResponse)
                .toList();
        return ApiResponse.success("Cards retrieved successfully.", cards);
    }

    @Override
    @Transactional
    public ApiResponse<BankCardResponse> addCard(User user, BankCardRequest request) {
        List<BankCard> existing = bankCardRepository.findByUserIdOrderByDefaultCardDescCreatedAtDesc(user.getId());
        boolean shouldBeDefault = request.isDefaultCard() || existing.isEmpty();
        if (shouldBeDefault) {
            clearDefaultForUser(existing);
        }

        BankCard card = BankCard.builder()
                .user(user)
                .brand(request.getBrand().trim())
                .last4(request.getLast4().trim())
                .expiryMonth(request.getExpiryMonth().trim())
                .expiryYear(request.getExpiryYear().trim())
                .cardholderName(request.getCardholderName().trim())
                .defaultCard(shouldBeDefault)
                .colorHex(request.getColorHex() != null && !request.getColorHex().isBlank() ? request.getColorHex() : "#4e83ff")
                .build();

        card = bankCardRepository.save(card);
        return ApiResponse.success("Card added successfully.", toResponse(card));
    }

    @Override
    @Transactional
    public ApiResponse<BankCardResponse> updateCard(User user, Long cardId, BankCardRequest request) {
        BankCard card = getOwnedCard(user, cardId);
        if (request.isDefaultCard() && !card.isDefaultCard()) {
            clearDefaultForUser(bankCardRepository.findByUserIdOrderByDefaultCardDescCreatedAtDesc(user.getId()));
        }
        card.setBrand(request.getBrand().trim());
        card.setLast4(request.getLast4().trim());
        card.setExpiryMonth(request.getExpiryMonth().trim());
        card.setExpiryYear(request.getExpiryYear().trim());
        card.setCardholderName(request.getCardholderName().trim());
        if (request.getColorHex() != null && !request.getColorHex().isBlank()) {
            card.setColorHex(request.getColorHex());
        }
        if (request.isDefaultCard()) {
            card.setDefaultCard(true);
        }
        card = bankCardRepository.save(card);
        return ApiResponse.success("Card updated successfully.", toResponse(card));
    }

    @Override
    @Transactional
    public ApiResponse<Void> deleteCard(User user, Long cardId) {
        BankCard card = getOwnedCard(user, cardId);
        boolean wasDefault = card.isDefaultCard();
        bankCardRepository.delete(card);

        if (wasDefault) {
            List<BankCard> remaining = bankCardRepository.findByUserIdOrderByDefaultCardDescCreatedAtDesc(user.getId());
            if (!remaining.isEmpty()) {
                remaining.get(0).setDefaultCard(true);
                bankCardRepository.save(remaining.get(0));
            }
        }
        return ApiResponse.success("Card removed.", null);
    }

    @Override
    @Transactional
    public ApiResponse<BankCardResponse> setDefault(User user, Long cardId) {
        BankCard card = getOwnedCard(user, cardId);
        clearDefaultForUser(bankCardRepository.findByUserIdOrderByDefaultCardDescCreatedAtDesc(user.getId()));
        card.setDefaultCard(true);
        card = bankCardRepository.save(card);
        return ApiResponse.success("Default card updated.", toResponse(card));
    }

    private BankCard getOwnedCard(User user, Long cardId) {
        BankCard card = bankCardRepository.findById(cardId)
                .orElseThrow(() -> new ResourceNotFoundException("Card not found."));
        if (!card.getUser().getId().equals(user.getId())) {
            throw new ResourceNotFoundException("Card not found.");
        }
        return card;
    }

    private void clearDefaultForUser(List<BankCard> cards) {
        for (BankCard c : cards) {
            if (c.isDefaultCard()) {
                c.setDefaultCard(false);
                bankCardRepository.save(c);
            }
        }
    }

    private BankCardResponse toResponse(BankCard card) {
        String logo = card.getLogoUrl();
        if (logo == null || logo.isBlank()) {
            String b = card.getBrand() != null ? card.getBrand().toLowerCase() : "";
            if (b.contains("visa")) {
                logo = "https://www.google.com/s2/favicons?domain=visa.com&sz=128";
            } else if (b.contains("mastercard")) {
                logo = "https://www.google.com/s2/favicons?domain=mastercard.com&sz=128";
            }
        }
        return BankCardResponse.builder()
                .id(card.getId())
                .brand(card.getBrand())
                .last4(card.getLast4())
                .expiryMonth(card.getExpiryMonth())
                .expiryYear(card.getExpiryYear())
                .cardholderName(card.getCardholderName())
                .defaultCard(card.isDefaultCard())
                .colorHex(card.getColorHex())
                .providerCode(card.getProviderCode())
                .logoUrl(logo)
                .createdAt(card.getCreatedAt())
                .build();
    }
}

package com.smartwallet.neuropay.controller;

import com.smartwallet.neuropay.dto.request.BankCardRequest;
import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.BankCardResponse;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.service.BankCardService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/cards")
@RequiredArgsConstructor
public class BankCardController {

    private final BankCardService bankCardService;

    @GetMapping
    public ApiResponse<List<BankCardResponse>> getCards(@AuthenticationPrincipal User user) {
        return bankCardService.getCards(user);
    }

    @PostMapping
    public ApiResponse<BankCardResponse> addCard(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody BankCardRequest request
    ) {
        return bankCardService.addCard(user, request);
    }

    @PutMapping("/{id}")
    public ApiResponse<BankCardResponse> updateCard(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @Valid @RequestBody BankCardRequest request
    ) {
        return bankCardService.updateCard(user, id, request);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deleteCard(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return bankCardService.deleteCard(user, id);
    }

    @PatchMapping("/{id}/default")
    public ApiResponse<BankCardResponse> setDefault(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return bankCardService.setDefault(user, id);
    }
}

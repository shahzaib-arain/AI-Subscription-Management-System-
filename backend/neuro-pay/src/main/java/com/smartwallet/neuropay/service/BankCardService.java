package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.dto.request.BankCardRequest;
import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.BankCardResponse;
import com.smartwallet.neuropay.entity.User;

import java.util.List;

public interface BankCardService {
    ApiResponse<List<BankCardResponse>> getCards(User user);
    ApiResponse<BankCardResponse> addCard(User user, BankCardRequest request);
    ApiResponse<BankCardResponse> updateCard(User user, Long cardId, BankCardRequest request);
    ApiResponse<Void> deleteCard(User user, Long cardId);
    ApiResponse<BankCardResponse> setDefault(User user, Long cardId);
}

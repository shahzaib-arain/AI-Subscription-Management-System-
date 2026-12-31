package com.smartwallet.neuropay.controller;

import com.smartwallet.neuropay.dto.request.DepositRequest;
import com.smartwallet.neuropay.dto.request.LocalDepositConfirmRequest;
import com.smartwallet.neuropay.dto.request.LocalDepositInitiateRequest;
import com.smartwallet.neuropay.dto.request.StripeCheckoutRequest;
import com.smartwallet.neuropay.dto.request.StripeVerifyRequest;
import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.LocalDepositInitiateResponse;
import com.smartwallet.neuropay.dto.response.StripeCheckoutResponse;
import com.smartwallet.neuropay.dto.response.WalletResponse;
import com.smartwallet.neuropay.dto.response.WalletTransactionResponse;
import com.smartwallet.neuropay.entity.FundingProvider;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.service.LocalWalletGatewayService;
import com.smartwallet.neuropay.service.StripeService;
import com.smartwallet.neuropay.service.WalletService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * All routes here require a valid JWT — SecurityConfig only whitelists
 * /auth/**, so anything under /wallet is authenticated by default.
 */
@RestController
@RequestMapping("/wallet")
@RequiredArgsConstructor
public class WalletController {

    private final WalletService walletService;
    private final StripeService stripeService;
    private final LocalWalletGatewayService localWalletGatewayService;
    private final com.smartwallet.neuropay.service.VirtualCardService virtualCardService;
    private final com.smartwallet.neuropay.repository.UserRepository userRepository;

    @GetMapping
    public ApiResponse<WalletResponse> getWallet(@AuthenticationPrincipal User user) {
        return walletService.getWallet(user);
    }

    @PostMapping("/deposit")
    public ApiResponse<WalletResponse> deposit(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody DepositRequest request
    ) {
        return walletService.deposit(user, request);
    }

    @PostMapping("/freeze")
    public ApiResponse<WalletResponse> freeze(@AuthenticationPrincipal User user) {
        return walletService.freeze(user);
    }

    @PostMapping("/unfreeze")
    public ApiResponse<WalletResponse> unfreeze(@AuthenticationPrincipal User user) {
        return walletService.unfreeze(user);
    }

    @GetMapping("/transactions")
    public ApiResponse<List<WalletTransactionResponse>> getTransactions(@AuthenticationPrincipal User user) {
        return walletService.getTransactions(user);
    }

    @PostMapping("/stripe/checkout-session")
    public ApiResponse<StripeCheckoutResponse> createStripeCheckout(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody StripeCheckoutRequest request
    ) {
        return stripeService.createCheckoutSession(user, request);
    }

    @PostMapping("/stripe/verify-session")
    public ApiResponse<WalletResponse> verifyStripeSession(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody StripeVerifyRequest request
    ) {
        return stripeService.verifyAndCreditSession(user, request.getSessionId());
    }

    @PostMapping("/stripe/setup-test-card")
    public ApiResponse<String> setupStripeTestCard(@AuthenticationPrincipal User user) {
        var synced = stripeService.ensureCustomerWithTestCard(user);
        return ApiResponse.success("Stripe test card attached.", synced.getStripeCustomerId());
    }

    @GetMapping("/funding-providers")
    public ApiResponse<List<FundingProvider>> getFundingProviders() {
        return localWalletGatewayService.getPakistaniProviders();
    }

    @PostMapping("/local/initiate")
    public ApiResponse<LocalDepositInitiateResponse> initiateLocalDeposit(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody LocalDepositInitiateRequest request
    ) {
        return localWalletGatewayService.initiateDeposit(user, request);
    }

    @PostMapping("/local/confirm")
    public ApiResponse<WalletResponse> confirmLocalDeposit(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody LocalDepositConfirmRequest request
    ) {
        return localWalletGatewayService.confirmDeposit(user, request);
    }

    @PostMapping("/virtual-card/regenerate")
    public ApiResponse<String> regenerateVirtualCard(@AuthenticationPrincipal User user) {
        var vc = virtualCardService.issueVirtualCardForUser(user, null);
        return ApiResponse.success("Virtual card regenerated.", vc.getCardNumber());
    }
}

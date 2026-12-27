package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.dto.request.LocalDepositConfirmRequest;
import com.smartwallet.neuropay.dto.request.LocalDepositInitiateRequest;
import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.LocalDepositInitiateResponse;
import com.smartwallet.neuropay.dto.response.WalletResponse;
import com.smartwallet.neuropay.entity.BankCard;
import com.smartwallet.neuropay.entity.FundingProvider;
import com.smartwallet.neuropay.entity.LocalDepositRequest;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.exception.ResourceNotFoundException;
import com.smartwallet.neuropay.exception.WalletOperationException;
import com.smartwallet.neuropay.repository.BankCardRepository;
import com.smartwallet.neuropay.repository.FundingProviderRepository;
import com.smartwallet.neuropay.repository.LocalDepositRequestRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class LocalWalletGatewayService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final FundingProviderRepository fundingProviderRepository;
    private final LocalDepositRequestRepository depositRequestRepository;
    private final BankCardRepository bankCardRepository;
    private final WalletService walletService;

    public ApiResponse<List<FundingProvider>> getPakistaniProviders() {
        return ApiResponse.success(
                "Pakistani funding providers retrieved.",
                fundingProviderRepository.findByCountryOrderByProviderTypeDescNameAsc("PK")
        );
    }

    @Transactional
    public ApiResponse<LocalDepositInitiateResponse> initiateDeposit(User user, LocalDepositInitiateRequest request) {
        FundingProvider provider = fundingProviderRepository.findByCodeIgnoreCase(request.getProviderCode())
                .orElseThrow(() -> new ResourceNotFoundException("Funding provider not found."));

        String digits = request.getAccountNumber().replaceAll("\\D", "");
        if ("WALLET".equalsIgnoreCase(provider.getProviderType())) {
            if (!digits.matches("^03\\d{9}$")) {
                throw new WalletOperationException("Enter a valid 11-digit Pakistani mobile number starting with 03 (e.g. 0300-1234567).");
            }
        } else {
            if (request.getCardholderName() == null || request.getCardholderName().isBlank()) {
                throw new WalletOperationException("Cardholder name is required.");
            }
            if (digits.length() != 16) {
                throw new WalletOperationException("Enter a valid 16-digit debit card number.");
            }
            validateExpiryAndCvv(request.getExpiryMonth(), request.getExpiryYear(), request.getCvv());
        }

        String otp = String.format("%06d", RANDOM.nextInt(1_000_000));
        String last4 = digits.substring(digits.length() - 4);
        String masked = "•••• " + last4;
        String fingerprint = sha256Hex(provider.getCode() + ":" + digits);

        // Store only masked last4 + SHA-256 fingerprint — never raw PAN or CVV.
        LocalDepositRequest saved = depositRequestRepository.save(LocalDepositRequest.builder()
                .user(user)
                .providerCode(provider.getCode())
                .providerName(provider.getName())
                .accountNumber(masked)
                .cardFingerprint(fingerprint)
                .cardholderName(request.getCardholderName() != null ? request.getCardholderName().trim() : null)
                .expiryMonth(request.getExpiryMonth())
                .expiryYear(request.getExpiryYear())
                .saveCard(request.isSaveCard())
                .amount(request.getAmount())
                .otpCode(otp)
                .status("PENDING")
                .build());

        log.info("Initiated {} OTP deposit {} for {} ({})", provider.getName(), saved.getId(), user.getEmail(), masked);

        return ApiResponse.success("OTP sent to your " + provider.getName() + " account.",
                LocalDepositInitiateResponse.builder()
                        .requestId(saved.getId())
                        .providerName(provider.getName())
                        .maskedAccount(masked)
                        .demoOtp(otp)
                        .build());
    }

    @Transactional
    public ApiResponse<WalletResponse> confirmDeposit(User user, LocalDepositConfirmRequest request) {
        LocalDepositRequest depositReq = depositRequestRepository.findById(request.getRequestId())
                .orElseThrow(() -> new ResourceNotFoundException("Deposit request not found."));

        if (!depositReq.getUser().getId().equals(user.getId())) {
            throw new ResourceNotFoundException("Deposit request not found.");
        }
        if ("COMPLETED".equals(depositReq.getStatus())) {
            return walletService.getWallet(user);
        }
        if (depositReq.getExpiresAt().isBefore(LocalDateTime.now())) {
            depositReq.setStatus("EXPIRED");
            depositRequestRepository.save(depositReq);
            throw new WalletOperationException("OTP expired. Please initiate a new deposit.");
        }
        if (!depositReq.getOtpCode().equals(request.getOtp().trim())) {
            throw new WalletOperationException("Invalid OTP code. Please check and try again.");
        }

        String prefix = depositReq.getProviderCode().substring(0, Math.min(2, depositReq.getProviderCode().length()));
        String extRef = prefix + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        depositReq.setStatus("COMPLETED");
        depositReq.setExternalRef(extRef);
        depositRequestRepository.save(depositReq);

        // Save masked card/wallet metadata to bank_cards when requested
        if (depositReq.isSaveCard()) {
            String last4 = depositReq.getAccountNumber().replaceAll("\\D", "");
            if (last4.length() == 4
                    && !bankCardRepository.existsByUserIdAndBrandAndLast4(user.getId(), depositReq.getProviderName(), last4)) {
                FundingProvider fp = fundingProviderRepository.findByCodeIgnoreCase(depositReq.getProviderCode()).orElse(null);
                boolean hasCards = !bankCardRepository.findByUserIdOrderByDefaultCardDescCreatedAtDesc(user.getId()).isEmpty();
                String expMonth = depositReq.getExpiryMonth() != null ? depositReq.getExpiryMonth() : "00";
                String expYear = depositReq.getExpiryYear() != null ? depositReq.getExpiryYear() : "00";
                String holder = depositReq.getCardholderName() != null && !depositReq.getCardholderName().isBlank()
                        ? depositReq.getCardholderName()
                        : user.getFullName();
                bankCardRepository.save(BankCard.builder()
                        .user(user)
                        .brand(depositReq.getProviderName())
                        .last4(last4)
                        .expiryMonth(expMonth)
                        .expiryYear(expYear)
                        .cardholderName(holder)
                        .defaultCard(!hasCards)
                        .colorHex(fp != null && fp.getColorHex() != null ? fp.getColorHex() : "#14ed9e")
                        .providerCode(depositReq.getProviderCode())
                        .logoUrl(fp != null ? fp.getLogoUrl() : null)
                        .build());
            }
        }

        return walletService.depositFromLocalGateway(
                user,
                depositReq.getAmount(),
                depositReq.getProviderName(),
                extRef
        );
    }

    private void validateExpiryAndCvv(String monthStr, String yearStr, String cvv) {
        if (monthStr == null || !monthStr.matches("^(0[1-9]|1[0-2])$")
                || yearStr == null || !yearStr.matches("^\\d{2}$")) {
            throw new WalletOperationException("Enter a valid expiry date (MM/YY).");
        }
        int month = Integer.parseInt(monthStr);
        int year = 2000 + Integer.parseInt(yearStr);
        if (YearMonth.of(year, month).isBefore(YearMonth.now())) {
            throw new WalletOperationException("This debit card is expired.");
        }
        if (cvv == null || !cvv.matches("^\\d{3,4}$")) {
            throw new WalletOperationException("Enter a valid 3 or 4-digit CVV.");
        }
    }

    private String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            return null;
        }
    }
}

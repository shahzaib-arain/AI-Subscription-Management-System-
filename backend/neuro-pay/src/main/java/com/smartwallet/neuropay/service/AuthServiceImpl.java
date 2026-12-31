package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.dto.request.*;
import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.AuthResponse;
import com.smartwallet.neuropay.entity.PasswordResetToken;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.enums.Role;
import com.smartwallet.neuropay.exception.InvalidTokenException;
import com.smartwallet.neuropay.exception.ResourceNotFoundException;
import com.smartwallet.neuropay.exception.UserAlreadyExistsException;
import com.smartwallet.neuropay.repository.PasswordResetTokenRepository;
import com.smartwallet.neuropay.repository.UserRepository;
import com.smartwallet.neuropay.security.JwtService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final VirtualCardService virtualCardService;
    private final MailService mailService;
    private final WalletService walletService;

    @Value("${application.frontend-url}")
    private String frontendUrl;

    @Value("${application.password-reset-token-expiry}")
    private int tokenExpiryMinutes;

    @Value("${application.jwt.expiration}")
    private long jwtExpiration;

    private static final String DEMO_MOBILE_OTP = "123456";

    @Override
    public ApiResponse<Void> sendMobileOtp(String phoneNumber) {
        String clean = phoneNumber == null ? "" : phoneNumber.replaceAll("\\D", "");
        if (!clean.matches("^03\\d{9}$")) {
            throw new InvalidTokenException("Enter a valid 11-digit Pakistani mobile number starting with 03.");
        }
        if (userRepository.existsByPhoneNumber(clean)) {
            throw new UserAlreadyExistsException("This mobile number is already registered. Please sign in instead.");
        }
        log.info("Simulated mobile OTP {} generated for {}", DEMO_MOBILE_OTP, clean);
        return ApiResponse.success("OTP sent to " + clean + ".", null);
    }

    @Override
    public ApiResponse<Void> verifyMobileOtp(String phoneNumber, String otp) {
        if (otp == null || !DEMO_MOBILE_OTP.equals(otp.trim())) {
            throw new InvalidTokenException("Invalid OTP. Please try again.");
        }
        return ApiResponse.success("Mobile number verified.", null);
    }

    @Override
    public ApiResponse<java.util.Map<String, Object>> checkNeuroPayId(String neuroPayId) {
        String clean = neuroPayId == null ? "" : neuroPayId.toLowerCase().trim();
        boolean valid = clean.matches("^[a-z0-9._]{3,30}@neuropay$");
        boolean taken = !valid || userRepository.existsByNeuroPayId(clean);
        String base = clean.contains("@") ? clean.substring(0, clean.indexOf("@")) : clean;
        base = base.replaceAll("[^a-z0-9]", "");
        if (base.isBlank()) base = "user";
        String suggestion = base + (100 + new java.security.SecureRandom().nextInt(900)) + "@neuropay";
        return ApiResponse.success("Availability checked.", java.util.Map.of(
                "available", !taken,
                "valid", valid,
                "suggestion", suggestion
        ));
    }

    @Override
    public ApiResponse<Void> sendForgotPasswordOtp(String phoneNumber) {
        String clean = phoneNumber == null ? "" : phoneNumber.replaceAll("\\D", "");
        if (!clean.matches("^03\\d{9}$")) {
            throw new InvalidTokenException("Enter a valid 11-digit Pakistani mobile number starting with 03.");
        }
        userRepository.findByPhoneNumber(clean)
                .orElseThrow(() -> new ResourceNotFoundException("No account found with this mobile number."));
        log.info("Simulated forgot-password OTP {} generated for {}", DEMO_MOBILE_OTP, clean);
        return ApiResponse.success("OTP sent to " + clean + ".", null);
    }

    @Override
    @Transactional
    public ApiResponse<Void> resetPasswordByPhoneOtp(String phoneNumber, String otp, String newPassword) {
        String clean = phoneNumber == null ? "" : phoneNumber.replaceAll("\\D", "");
        if (otp == null || !DEMO_MOBILE_OTP.equals(otp.trim())) {
            throw new InvalidTokenException("Invalid OTP. Please try again.");
        }
        if (newPassword == null || newPassword.length() < 8) {
            throw new InvalidTokenException("Password must be at least 8 characters.");
        }
        User user = userRepository.findByPhoneNumber(clean)
                .orElseThrow(() -> new ResourceNotFoundException("No account found with this mobile number."));
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        return ApiResponse.success("Password reset successfully. Please sign in.", null);
    }

    @Override
    @Transactional
    public ApiResponse<AuthResponse> signUp(SignUpRequest request) {
        String cleanEmail = (request.getEmail() != null && !request.getEmail().isBlank())
                ? request.getEmail().toLowerCase().trim()
                : null;
        if (cleanEmail != null && userRepository.existsByEmail(cleanEmail)) {
            throw new UserAlreadyExistsException("An account with this email already exists.");
        }
        String cleanPhone = request.getPhoneNumber().replaceAll("\\D", "");
        if (userRepository.existsByPhoneNumber(cleanPhone)) {
            throw new UserAlreadyExistsException("This mobile number is already registered. Please sign in instead.");
        }
        if (request.getOtp() != null && !request.getOtp().isBlank() && !DEMO_MOBILE_OTP.equals(request.getOtp().trim())) {
            throw new InvalidTokenException("Invalid mobile OTP.");
        }
        if (request.getCnicNumber() != null && !request.getCnicNumber().isBlank()
                && userRepository.existsByCnicNumber(request.getCnicNumber().trim())) {
            throw new UserAlreadyExistsException("An account with this CNIC already exists.");
        }
        String npId = request.getNeuroPayId() != null && !request.getNeuroPayId().isBlank()
                ? request.getNeuroPayId().toLowerCase().trim()
                : null;
        if (npId != null && userRepository.existsByNeuroPayId(npId)) {
            throw new UserAlreadyExistsException("This NeuroPay ID is already taken.");
        }
        if (request.getDateOfBirth() != null
                && Period.between(request.getDateOfBirth(), LocalDate.now()).getYears() < 18) {
            throw new InvalidTokenException("You must be at least 18 years old to open a NeuroPay wallet.");
        }

        String virtualCardNumber = virtualCardService.generateUniqueVirtualCardNumber();

        User user = User.builder()
                .fullName(request.getFullName().trim())
                .email(cleanEmail)
                .password(passwordEncoder.encode(request.getPassword()))
                .phoneNumber(cleanPhone)
                .virtualCardNumber(virtualCardNumber)
                .cnicNumber(request.getCnicNumber() != null && !request.getCnicNumber().isBlank()
                        ? request.getCnicNumber().trim() : null)
                .cnicFrontImage(request.getCnicFrontImage())
                .cnicBackImage(request.getCnicBackImage())
                .selfieImage(request.getSelfieImage())
                .address(request.getAddress())
                .dateOfBirth(request.getDateOfBirth())
                .neuroPayId(npId)
                .mpinHash(request.getMpin() != null && !request.getMpin().isBlank()
                        ? passwordEncoder.encode(request.getMpin().trim()) : null)
                .role(Role.CUSTOMER)
                .build();

        userRepository.save(user);
        virtualCardService.saveVirtualCard(user, null, virtualCardNumber);
        walletService.createWalletForUser(user);

        // Send welcome email asynchronously if email was provided
        if (user.getEmail() != null && !user.getEmail().isBlank()) {
            mailService.sendWelcomeEmail(user.getEmail(), user.getFullName(), virtualCardNumber);
        }

        String accessToken = jwtService.generateToken(user);
        String refreshToken = jwtService.generateRefreshToken(user);

        log.info("New user registered: {}", user.getUsername());

        return ApiResponse.success("Account created successfully! Welcome to NeuroPay.", buildAuthResponse(user, accessToken, refreshToken));
    }

    @Override
    public ApiResponse<AuthResponse> signIn(SignInRequest request) {
        String identifier;
        if (request.getPhoneNumber() != null && !request.getPhoneNumber().isBlank()) {
            identifier = request.getPhoneNumber().replaceAll("\\D", "");
        } else if (request.getEmail() != null && !request.getEmail().isBlank()) {
            identifier = request.getEmail().toLowerCase().trim();
        } else {
            throw new InvalidTokenException("Mobile number is required.");
        }

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(identifier, request.getPassword())
        );

        User user = userRepository.findByPhoneNumber(identifier)
                .or(() -> userRepository.findByEmail(identifier))
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        String accessToken = jwtService.generateToken(user);
        String refreshToken = jwtService.generateRefreshToken(user);

        log.info("User signed in: {}", user.getUsername());

        return ApiResponse.success("Signed in successfully.", buildAuthResponse(user, accessToken, refreshToken));
    }

    @Override
    @Transactional
    public ApiResponse<Void> forgotPassword(ForgotPasswordRequest request) {
        // Always return success to prevent email enumeration attacks
        userRepository.findByEmail(request.getEmail().toLowerCase().trim()).ifPresent(user -> {
            // Delete any existing tokens for this user
            tokenRepository.deleteAllByUserId(user.getId());

            String token = UUID.randomUUID().toString();
            PasswordResetToken resetToken = PasswordResetToken.builder()
                    .token(token)
                    .user(user)
                    .expiresAt(LocalDateTime.now().plusMinutes(tokenExpiryMinutes))
                    .used(false)
                    .build();

            tokenRepository.save(resetToken);

            String resetLink = frontendUrl + "/auth/reset-password?token=" + token;
            mailService.sendPasswordResetEmail(user.getEmail(), user.getFullName(), resetLink);

            log.info("Password reset email triggered for: {}", user.getEmail());
        });

        return ApiResponse.success("If this email is registered, you'll receive a password reset link shortly.");
    }

    @Override
    @Transactional
    public ApiResponse<Void> resetPassword(ResetPasswordRequest request) {
        PasswordResetToken resetToken = tokenRepository.findByToken(request.getToken())
                .orElseThrow(() -> new InvalidTokenException("Invalid or expired password reset token."));

        if (resetToken.isExpired()) {
            throw new InvalidTokenException("This password reset link has expired. Please request a new one.");
        }

        if (resetToken.isUsed()) {
            throw new InvalidTokenException("This password reset link has already been used.");
        }

        User user = resetToken.getUser();
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);

        resetToken.setUsed(true);
        tokenRepository.save(resetToken);

        log.info("Password reset successful for: {}", user.getEmail());

        return ApiResponse.success("Password has been reset successfully. Please sign in with your new password.");
    }

    private AuthResponse buildAuthResponse(User user, String accessToken, String refreshToken) {
        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .expiresIn(jwtExpiration)
                .user(AuthResponse.UserInfo.builder()
                        .id(user.getId())
                        .fullName(user.getFullName())
                        .email(user.getEmail())
                        .phoneNumber(user.getPhoneNumber())
                        .virtualCardNumber(user.getVirtualCardNumber())
                        .neuroPayId(user.getNeuroPayId())
                        .hasMpin(user.getMpinHash() != null && !user.getMpinHash().isBlank())
                        .role(user.getRole().name())
                        .build())
                .build();
    }
}
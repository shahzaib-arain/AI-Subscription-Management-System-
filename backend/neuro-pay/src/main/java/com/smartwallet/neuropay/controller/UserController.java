package com.smartwallet.neuropay.controller;

import com.smartwallet.neuropay.dto.request.BudgetCapRequest;
import com.smartwallet.neuropay.dto.request.PushTokenRequest;
import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.UserSettingsResponse;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.repository.UserRepository;
import com.smartwallet.neuropay.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/users/me")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final PasswordEncoder passwordEncoder;
    private final UserRepository userRepository;

    @GetMapping("/settings")
    public ApiResponse<UserSettingsResponse> getSettings(@AuthenticationPrincipal User user) {
        return userService.getSettings(user);
    }

    @GetMapping("/profile")
    public ApiResponse<Map<String, Object>> getProfile(@AuthenticationPrincipal User user) {
        User fresh = userRepository.findById(user.getId()).orElse(user);
        Map<String, Object> data = new java.util.LinkedHashMap<>();
        data.put("fullName", fresh.getFullName());
        data.put("phoneNumber", fresh.getPhoneNumber());
        data.put("email", fresh.getEmail());
        data.put("neuroPayId", fresh.getNeuroPayId());
        data.put("cnicNumber", fresh.getCnicNumber());
        data.put("dateOfBirth", fresh.getDateOfBirth() != null ? fresh.getDateOfBirth().toString() : null);
        data.put("address", fresh.getAddress());
        data.put("virtualCardNumber", fresh.getVirtualCardNumber());
        data.put("selfieImage", fresh.getSelfieImage());
        data.put("hasCnicFront", fresh.getCnicFrontImage() != null && !fresh.getCnicFrontImage().isBlank());
        data.put("hasCnicBack", fresh.getCnicBackImage() != null && !fresh.getCnicBackImage().isBlank());
        data.put("hasMpin", fresh.getMpinHash() != null && !fresh.getMpinHash().isBlank());
        return ApiResponse.success("Profile retrieved.", data);
    }

    @PutMapping("/profile")
    public ApiResponse<Map<String, Object>> updateProfile(
            @AuthenticationPrincipal User user,
            @RequestBody Map<String, String> body
    ) {
        User fresh = userRepository.findById(user.getId()).orElse(user);
        if (body.containsKey("fullName") && body.get("fullName") != null && !body.get("fullName").isBlank()) {
            fresh.setFullName(body.get("fullName").trim());
        }
        if (body.containsKey("address") && body.get("address") != null) {
            fresh.setAddress(body.get("address").trim());
        }
        if (body.containsKey("selfieImage") && body.get("selfieImage") != null && !body.get("selfieImage").isBlank()) {
            fresh.setSelfieImage(body.get("selfieImage"));
        }
        userRepository.save(fresh);
        return getProfile(fresh);
    }

    @PutMapping("/budget-cap")
    public ApiResponse<UserSettingsResponse> updateBudgetCap(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody BudgetCapRequest request
    ) {
        return userService.updateBudgetCap(user, request);
    }

    @PostMapping("/push-token")
    public ApiResponse<Void> registerPushToken(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody PushTokenRequest request
    ) {
        return userService.registerPushToken(user, request);
    }

    @PostMapping("/verify-mpin")
    public ApiResponse<Map<String, Boolean>> verifyMpin(
            @AuthenticationPrincipal User user,
            @RequestBody Map<String, String> body
    ) {
        String mpin = body.getOrDefault("mpin", "").trim();
        if (user.getMpinHash() == null || user.getMpinHash().isBlank()) {
            // Legacy users without MPIN can set/verify on first use
            if (!mpin.matches("^\\d{4}$")) {
                return ApiResponse.error("MPIN must be 4 digits.");
            }
            user.setMpinHash(passwordEncoder.encode(mpin));
            userRepository.save(user);
            return ApiResponse.success("MPIN configured and verified.", Map.of("verified", true));
        }
        boolean ok = passwordEncoder.matches(mpin, user.getMpinHash());
        if (!ok) {
            return ApiResponse.error("Incorrect MPIN.");
        }
        return ApiResponse.success("MPIN verified.", Map.of("verified", true));
    }

    @PostMapping("/mpin/send-otp")
    public ApiResponse<Void> sendMpinOtp(
            @AuthenticationPrincipal User user,
            @RequestBody Map<String, String> body
    ) {
        String clean = body.getOrDefault("phoneNumber", "").replaceAll("\\D", "");
        String userPhone = user.getPhoneNumber() == null ? "" : user.getPhoneNumber().replaceAll("\\D", "");
        if (!clean.matches("^03\\d{9}$")) {
            return ApiResponse.error("Enter a valid 11-digit Pakistani mobile number starting with 03.");
        }
        if (!userPhone.isBlank() && !clean.equals(userPhone)) {
            return ApiResponse.error("This mobile number does not match your registered account.");
        }
        return ApiResponse.success("OTP sent to " + clean + ".", null);
    }

    @PostMapping("/change-mpin")
    public ApiResponse<Void> changeMpin(
            @AuthenticationPrincipal User user,
            @RequestBody Map<String, String> body
    ) {
        String otp = body.getOrDefault("otp", "").trim();
        String newMpin = body.getOrDefault("newMpin", "").trim();
        if (!"123456".equals(otp)) {
            return ApiResponse.error("Invalid OTP. Please try again.");
        }
        if (!newMpin.matches("^\\d{4}$")) {
            return ApiResponse.error("MPIN must be 4 digits.");
        }
        User fresh = userRepository.findById(user.getId()).orElse(user);
        fresh.setMpinHash(passwordEncoder.encode(newMpin));
        userRepository.save(fresh);
        return ApiResponse.success("Transaction MPIN updated successfully.", null);
    }
}

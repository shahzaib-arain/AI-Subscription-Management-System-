package com.smartwallet.neuropay.dto.request;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.time.LocalDate;

@Data
public class SignUpRequest {

    @NotBlank(message = "Full name is required")
    @Size(min = 2, max = 100, message = "Full name must be between 2 and 100 characters")
    private String fullName;

    @Email(message = "Please provide a valid email address")
    private String email;

    @NotBlank(message = "Password is required")
    @Size(min = 8, message = "Password must be at least 8 characters")
    private String password;

    @NotBlank(message = "Phone number is required")
    @Pattern(regexp = "^03\\d{9}$|^\\+?[1-9]\\d{1,14}$", message = "Please provide a valid Pakistani mobile number (e.g. 03123456789)")
    private String phoneNumber;

    @Pattern(regexp = "^\\d{5}-\\d{7}-\\d$", message = "CNIC must be in XXXXX-XXXXXXX-X format")
    private String cnicNumber;

    private String cnicFrontImage;
    private String cnicBackImage;
    private String selfieImage;
    private String address;
    private LocalDate dateOfBirth;
    private String neuroPayId;

    @Pattern(regexp = "^\\d{4}$", message = "MPIN must be 4 digits")
    private String mpin;

    private String otp;
}
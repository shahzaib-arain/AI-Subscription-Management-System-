package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.dto.request.StripeCheckoutRequest;
import com.smartwallet.neuropay.dto.response.ApiResponse;
import com.smartwallet.neuropay.dto.response.StripeCheckoutResponse;
import com.smartwallet.neuropay.dto.response.WalletResponse;
import com.smartwallet.neuropay.entity.User;
import com.smartwallet.neuropay.exception.WalletOperationException;
import com.smartwallet.neuropay.repository.UserRepository;
import com.stripe.Stripe;
import com.stripe.exception.StripeException;
import com.stripe.model.Customer;
import com.stripe.model.PaymentIntent;
import com.stripe.model.PaymentMethod;
import com.stripe.model.checkout.Session;
import com.stripe.param.CustomerCreateParams;
import com.stripe.param.PaymentIntentCreateParams;
import com.stripe.param.PaymentMethodAttachParams;
import com.stripe.param.checkout.SessionCreateParams;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
@RequiredArgsConstructor
@Slf4j
public class StripeService {

    private final WalletService walletService;
    private final UserRepository userRepository;

    @Value("${application.stripe.secret-key:}")
    private String stripeSecretKey;

    @Value("${application.frontend-url:http://localhost:8081}")
    private String frontendUrl;

    public ApiResponse<StripeCheckoutResponse> createCheckoutSession(User user, StripeCheckoutRequest request) {
        ensureConfigured();
        Stripe.apiKey = stripeSecretKey;

        long amountInCents = request.getAmount()
                .multiply(BigDecimal.valueOf(100))
                .setScale(0, RoundingMode.HALF_UP)
                .longValue();

        String baseSuccess = (request.getSuccessUrl() != null && !request.getSuccessUrl().isBlank())
                ? request.getSuccessUrl()
                : frontendUrl + "/wallet?stripe_status=success";
        String separator = baseSuccess.contains("?") ? "&" : "?";
        String successUrl = baseSuccess + separator + "session_id={CHECKOUT_SESSION_ID}";

        String cancelUrl = (request.getCancelUrl() != null && !request.getCancelUrl().isBlank())
                ? request.getCancelUrl()
                : frontendUrl + "/wallet?stripe_status=cancel";

        try {
            SessionCreateParams params = SessionCreateParams.builder()
                    .setMode(SessionCreateParams.Mode.PAYMENT)
                    .setSuccessUrl(successUrl)
                    .setCancelUrl(cancelUrl)
                    .setClientReferenceId(user.getId().toString())
                    .setCustomerEmail(user.getEmail())
                    .addLineItem(
                            SessionCreateParams.LineItem.builder()
                                    .setQuantity(1L)
                                    .setPriceData(
                                            SessionCreateParams.LineItem.PriceData.builder()
                                                    .setCurrency("pkr")
                                                    .setUnitAmount(amountInCents)
                                                    .setProductData(
                                                            SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                                                    .setName("NeuroPay Wallet Top-Up")
                                                                    .setDescription("Add funds to your NeuroPay virtual wallet")
                                                                    .build()
                                                    )
                                                    .build()
                                    )
                                    .build()
                    )
                    .build();

            Session session = Session.create(params);
            return ApiResponse.success("Stripe Checkout session created.",
                    StripeCheckoutResponse.builder()
                            .sessionId(session.getId())
                            .checkoutUrl(session.getUrl())
                            .build());
        } catch (StripeException e) {
            log.error("Stripe session creation failed: {}", e.getMessage());
            throw new WalletOperationException("Stripe error: " + e.getMessage());
        }
    }

    public ApiResponse<WalletResponse> verifyAndCreditSession(User user, String sessionId) {
        ensureConfigured();
        Stripe.apiKey = stripeSecretKey;

        try {
            Session session = Session.retrieve(sessionId);
            if (!"paid".equalsIgnoreCase(session.getPaymentStatus())) {
                throw new WalletOperationException("Payment is not completed yet (status: " + session.getPaymentStatus() + ").");
            }
            if (session.getClientReferenceId() != null && !session.getClientReferenceId().equals(user.getId().toString())) {
                throw new WalletOperationException("This Stripe session does not belong to the current user.");
            }
            long cents = session.getAmountTotal() != null ? session.getAmountTotal() : 0L;
            BigDecimal amount = BigDecimal.valueOf(cents).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            return walletService.depositFromStripe(user, amount, session.getId());
        } catch (StripeException e) {
            log.error("Stripe session verification failed: {}", e.getMessage());
            throw new WalletOperationException("Unable to verify Stripe payment: " + e.getMessage());
        }
    }

    /**
     * Ensures the user has a Stripe Customer and an attached Stripe test Visa
     * card (pm_card_visa, ending in 4242) so subscription purchases can be
     * charged directly through Stripe and appear in the Stripe Dashboard.
     */
    public User ensureCustomerWithTestCard(User user) {
        ensureConfigured();
        Stripe.apiKey = stripeSecretKey;

        try {
            boolean changed = false;
            if (user.getStripeCustomerId() == null || user.getStripeCustomerId().isBlank()) {
                Customer customer = Customer.create(CustomerCreateParams.builder()
                        .setName(user.getFullName())
                        .setEmail(user.getEmail())
                        .build());
                user.setStripeCustomerId(customer.getId());
                changed = true;
            }
            if (user.getStripePaymentMethodId() == null || user.getStripePaymentMethodId().isBlank()) {
                PaymentMethod pm = PaymentMethod.retrieve("pm_card_visa");
                PaymentMethod attached = pm.attach(PaymentMethodAttachParams.builder()
                        .setCustomer(user.getStripeCustomerId())
                        .build());
                user.setStripePaymentMethodId(attached.getId());
                changed = true;
            }
            if (changed) {
                user = userRepository.save(user);
            }
            return user;
        } catch (StripeException e) {
            log.error("Failed to attach Stripe test card: {}", e.getMessage());
            throw new WalletOperationException("Stripe customer setup failed: " + e.getMessage());
        }
    }

    /**
     * Charges the user's saved Stripe test card via PaymentIntent so the
     * subscription charge appears directly on the Stripe Dashboard.
     */
    public String chargeSubscription(User user, BigDecimal amount, String description) {
        User syncedUser = ensureCustomerWithTestCard(user);
        Stripe.apiKey = stripeSecretKey;

        long amountInCents = amount.multiply(BigDecimal.valueOf(100))
                .setScale(0, RoundingMode.HALF_UP)
                .longValue();

        try {
            PaymentIntentCreateParams params = PaymentIntentCreateParams.builder()
                    .setAmount(amountInCents)
                    .setCurrency("pkr")
                    .setCustomer(syncedUser.getStripeCustomerId())
                    .setPaymentMethod(syncedUser.getStripePaymentMethodId())
                    .setConfirm(true)
                    .setOffSession(true)
                    .setDescription(description)
                    .addPaymentMethodType("card")
                    .build();

            PaymentIntent intent = PaymentIntent.create(params);
            log.info("Stripe PaymentIntent {} succeeded for {} ({})", intent.getId(), syncedUser.getEmail(), description);
            return intent.getId();
        } catch (StripeException e) {
            log.error("Stripe subscription charge failed: {}", e.getMessage());
            throw new WalletOperationException("Stripe charge failed: " + e.getMessage());
        }
    }

    private void ensureConfigured() {
        if (stripeSecretKey == null || stripeSecretKey.isBlank()) {
            throw new WalletOperationException("Stripe is not configured on the server. Add STRIPE_SECRET_KEY to backend .env.");
        }
    }
}

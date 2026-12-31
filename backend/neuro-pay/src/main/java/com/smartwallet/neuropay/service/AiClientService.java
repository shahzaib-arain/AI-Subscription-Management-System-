package com.smartwallet.neuropay.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Lightweight HTTP client for the Python Scikit-learn AI microservice (DBSCAN + Isolation Forest).
 * Returns Optional.empty() when the Python service is offline so Spring Boot falls back
 * seamlessly to its built-in rule engine.
 */
@Service
@Slf4j
public class AiClientService {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    @Value("${application.ai-service-url:http://localhost:8000}")
    private String aiServiceUrl;

    public record AnomalyResult(boolean isAnomaly, boolean isPriceIncrease, double anomalyScore, String reason) {}

    public Optional<AnomalyResult> scoreTransaction(
            BigDecimal amount,
            List<BigDecimal> baselineAmounts,
            long daysSinceLast,
            int expectedIntervalDays
    ) {
        if (aiServiceUrl == null || aiServiceUrl.isBlank()) {
            return Optional.empty();
        }
        try {
            String payload = objectMapper.writeValueAsString(Map.of(
                    "amount", amount,
                    "baselineAmounts", baselineAmounts,
                    "daysSinceLast", daysSinceLast,
                    "expectedIntervalDays", expectedIntervalDays
            ));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(aiServiceUrl + "/score-anomaly"))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(2))
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                JsonNode node = objectMapper.readTree(response.body());
                return Optional.of(new AnomalyResult(
                        node.path("isAnomaly").asBoolean(false),
                        node.path("isPriceIncrease").asBoolean(false),
                        node.path("anomalyScore").asDouble(0.0),
                        node.path("reason").asText("NORMAL")
                ));
            }
        } catch (Exception e) {
            log.debug("Python AI service unavailable ({}); using built-in detector fallback", e.getMessage());
        }
        return Optional.empty();
    }
}

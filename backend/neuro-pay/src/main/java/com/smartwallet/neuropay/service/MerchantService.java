package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.entity.Merchant;
import com.smartwallet.neuropay.repository.MerchantRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.util.Map;

/**
 * The one place a Merchant ever gets looked up or created — used by both
 * TransactionSeederService (synthetic transaction history) and
 * PlanSeederService (marketplace catalog), so a merchant like "Netflix"
 * resolves to the same row no matter which seeder touches it first.
 */
@Service
@RequiredArgsConstructor
public class MerchantService {

    private static final Map<String, String> KNOWN_WEBSITES = Map.ofEntries(
            Map.entry("netflix", "https://www.netflix.com"),
            Map.entry("spotify", "https://www.spotify.com"),
            Map.entry("chatgpt", "https://chatgpt.com"),
            Map.entry("chatgpt plus", "https://chatgpt.com"),
            Map.entry("gemini", "https://gemini.google.com"),
            Map.entry("icloud+", "https://www.icloud.com"),
            Map.entry("google one", "https://one.google.com"),
            Map.entry("aws", "https://aws.amazon.com"),
            Map.entry("adobe cc", "https://www.adobe.com"),
            Map.entry("figma", "https://www.figma.com"),
            Map.entry("youtube premium", "https://www.youtube.com/premium"),
            Map.entry("microsoft 365", "https://www.microsoft.com/microsoft-365"),
            Map.entry("notion", "https://www.notion.so"),
            Map.entry("claude", "https://claude.ai"),
            Map.entry("canva", "https://www.canva.com"),
            Map.entry("github copilot", "https://github.com/features/copilot"),
            Map.entry("dropbox", "https://www.dropbox.com"),
            Map.entry("zoom workplace", "https://zoom.us"),
            Map.entry("grammarly", "https://www.grammarly.com"),
            Map.entry("linkedin premium", "https://www.linkedin.com/premium"),
            Map.entry("coursera plus", "https://www.coursera.org/courseraplus")
    );

    private final MerchantRepository merchantRepository;

    public Merchant getOrCreate(String name, String logoEmoji, String category) {
        return getOrCreate(name, logoEmoji, category, null);
    }

    @Transactional
    public Merchant getOrCreate(String name, String logoEmoji, String category, String websiteUrl) {
        String resolvedUrl = websiteUrl != null ? websiteUrl : KNOWN_WEBSITES.get(name.toLowerCase().trim());
        String resolvedLogo = deriveLogoUrl(resolvedUrl);
        return merchantRepository.findByNameIgnoreCase(name)
                .map(existing -> {
                    boolean dirty = false;
                    if (existing.getWebsiteUrl() == null && resolvedUrl != null) {
                        existing.setWebsiteUrl(resolvedUrl);
                        dirty = true;
                    }
                    if (existing.getLogoUrl() == null && resolvedLogo != null) {
                        existing.setLogoUrl(resolvedLogo);
                        dirty = true;
                    }
                    return dirty ? merchantRepository.save(existing) : existing;
                })
                .orElseGet(() -> merchantRepository.save(
                        Merchant.builder()
                                .name(name)
                                .logoEmoji(logoEmoji)
                                .logoUrl(resolvedLogo)
                                .category(category)
                                .websiteUrl(resolvedUrl)
                                .build()));
    }

    @Transactional
    public void backfillKnownWebsites() {
        merchantRepository.findAll().forEach(m -> {
            boolean dirty = false;
            if (m.getWebsiteUrl() == null) {
                String url = KNOWN_WEBSITES.get(m.getName().toLowerCase().trim());
                if (url != null) {
                    m.setWebsiteUrl(url);
                    dirty = true;
                }
            }
            if (m.getLogoUrl() == null && m.getWebsiteUrl() != null) {
                String logo = deriveLogoUrl(m.getWebsiteUrl());
                if (logo != null) {
                    m.setLogoUrl(logo);
                    dirty = true;
                }
            }
            if (dirty) {
                merchantRepository.save(m);
            }
        });
    }

    private String deriveLogoUrl(String websiteUrl) {
        if (websiteUrl == null || websiteUrl.isBlank()) return null;
        try {
            String host = URI.create(websiteUrl).getHost();
            if (host == null) return null;
            if (host.startsWith("www.")) host = host.substring(4);
            return "https://www.google.com/s2/favicons?domain=" + host + "&sz=128";
        } catch (Exception e) {
            return null;
        }
    }
}

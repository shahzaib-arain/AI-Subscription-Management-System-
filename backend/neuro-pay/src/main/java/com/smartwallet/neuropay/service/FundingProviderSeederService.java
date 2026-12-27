package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.entity.FundingProvider;
import com.smartwallet.neuropay.repository.FundingProviderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Seeds Pakistani banks and mobile wallets into funding_providers with their
 * official domain logos so the app displays real local funding options.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class FundingProviderSeederService {

    private final FundingProviderRepository fundingProviderRepository;

    private record SeedRow(String code, String name, String type, String domain, String color) {
    }

    @Transactional
    public void seedPakistaniProviders() {
        List<SeedRow> rows = List.of(
                // Pakistani Mobile Wallets
                new SeedRow("JAZZCASH", "JazzCash", "WALLET", "jazzcash.com.pk", "#d8232a"),
                new SeedRow("EASYPAISA", "EasyPaisa", "WALLET", "easypaisa.com.pk", "#00a859"),
                new SeedRow("SADAPAY", "SadaPay", "WALLET", "sadapay.pk", "#ff6b4a"),
                new SeedRow("NAYAPAY", "NayaPay", "WALLET", "nayapay.com", "#ff5a00"),

                // Pakistani Banks
                new SeedRow("HBL", "HBL (Habib Bank)", "BANK", "hbl.com", "#00856f"),
                new SeedRow("UBL", "UBL Digital", "BANK", "ubldigital.com", "#0072ce"),
                new SeedRow("MEEZAN", "Meezan Bank", "BANK", "meezanbank.com", "#5b2d82"),
                new SeedRow("MCB", "MCB Bank", "BANK", "mcb.com.pk", "#006838"),
                new SeedRow("ABL", "Allied Bank", "BANK", "abl.com", "#004b87"),
                new SeedRow("ALFALAH", "Bank Alfalah", "BANK", "bankalfalah.com", "#ed1c24"),
                new SeedRow("ASKARI", "Askari Bank", "BANK", "askaribank.com", "#005a8b"),
                new SeedRow("FAYSAL", "Faysal Bank", "BANK", "faysalbank.com", "#0066b3")
        );

        int added = 0;
        for (SeedRow row : rows) {
            if (fundingProviderRepository.findByCodeIgnoreCase(row.code()).isEmpty()) {
                fundingProviderRepository.save(FundingProvider.builder()
                        .code(row.code())
                        .name(row.name())
                        .providerType(row.type())
                        .country("PK")
                        .websiteUrl("https://www." + row.domain())
                        .logoUrl("https://www.google.com/s2/favicons?domain=" + row.domain() + "&sz=128")
                        .colorHex(row.color())
                        .build());
                added++;
            }
        }
        if (added > 0) {
            log.info("Seeded {} Pakistani funding provider(s)", added);
        }
    }
}

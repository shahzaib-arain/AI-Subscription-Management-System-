package com.smartwallet.neuropay.repository;

import com.smartwallet.neuropay.entity.FundingProvider;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FundingProviderRepository extends JpaRepository<FundingProvider, Long> {
    List<FundingProvider> findByCountryOrderByProviderTypeDescNameAsc(String country);
    Optional<FundingProvider> findByCodeIgnoreCase(String code);
}

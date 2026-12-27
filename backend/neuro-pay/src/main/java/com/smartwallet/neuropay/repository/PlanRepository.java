package com.smartwallet.neuropay.repository;

import com.smartwallet.neuropay.entity.Plan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PlanRepository extends JpaRepository<Plan, Long> {
    boolean existsByMerchantId(Long merchantId);
    List<Plan> findByMerchantId(Long merchantId);
}

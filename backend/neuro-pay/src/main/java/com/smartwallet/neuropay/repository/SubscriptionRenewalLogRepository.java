package com.smartwallet.neuropay.repository;

import com.smartwallet.neuropay.entity.SubscriptionRenewalLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SubscriptionRenewalLogRepository extends JpaRepository<SubscriptionRenewalLog, Long> {
    List<SubscriptionRenewalLog> findTop20BySubscriptionIdOrderByCreatedAtDesc(Long subscriptionId);
}

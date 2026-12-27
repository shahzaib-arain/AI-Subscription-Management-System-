package com.smartwallet.neuropay.repository;

import com.smartwallet.neuropay.entity.LocalDepositRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface LocalDepositRequestRepository extends JpaRepository<LocalDepositRequest, Long> {
}

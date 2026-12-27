package com.smartwallet.neuropay.repository;

import com.smartwallet.neuropay.entity.BankCard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BankCardRepository extends JpaRepository<BankCard, Long> {
    List<BankCard> findByUserIdOrderByDefaultCardDescCreatedAtDesc(Long userId);
    boolean existsByUserIdAndBrandAndLast4(Long userId, String brand, String last4);
}

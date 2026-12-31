package com.smartwallet.neuropay.repository;

import com.smartwallet.neuropay.entity.VirtualCard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VirtualCardRepository extends JpaRepository<VirtualCard, Long> {
    Optional<VirtualCard> findFirstByUserIdAndStatusOrderByCreatedAtDesc(Long userId, String status);
    Optional<VirtualCard> findByCardNumberAndStatus(String cardNumber, String status);
    List<VirtualCard> findByUserIdOrderByCreatedAtDesc(Long userId);
    boolean existsByCardNumber(String cardNumber);
}

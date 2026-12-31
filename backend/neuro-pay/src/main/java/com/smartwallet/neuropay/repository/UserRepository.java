package com.smartwallet.neuropay.repository;

import com.smartwallet.neuropay.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    Optional<User> findByVirtualCardNumber(String virtualCardNumber);
    boolean existsByEmail(String email);
    boolean existsByVirtualCardNumber(String virtualCardNumber);
}
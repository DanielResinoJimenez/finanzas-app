package com.thedan.finanzas.backend.repository;

import com.thedan.finanzas.backend.model.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {
    List<Transaction> findAllByOrderByTransactionDateDesc();
    List<Transaction> findByAccountIdOrderByTransactionDateDesc(Long accountId);
}
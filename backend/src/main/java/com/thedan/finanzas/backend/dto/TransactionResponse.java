package com.thedan.finanzas.backend.dto;

import com.thedan.finanzas.backend.model.Transaction;
import com.thedan.finanzas.backend.model.TransactionType;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record TransactionResponse(
        Long id,
        Long accountId,
        String accountName,
        TransactionType type,
        BigDecimal amount,
        String category,
        String description,
        LocalDateTime transactionDate
) {
    public static TransactionResponse fromEntity(Transaction tx) {
        return new TransactionResponse(
                tx.getId(),
                tx.getAccount().getId(),
                tx.getAccount().getName(),
                tx.getType(),
                tx.getAmount(),
                tx.getCategory(),
                tx.getDescription(),
                tx.getTransactionDate()
        );
    }
}
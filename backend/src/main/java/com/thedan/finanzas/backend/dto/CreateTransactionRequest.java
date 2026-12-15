package com.thedan.finanzas.backend.dto;

import com.thedan.finanzas.backend.model.TransactionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record CreateTransactionRequest(
        @NotNull(message = "El ID de cuenta origen es obligatorio")
        Long accountId,

        // Opcional: solo se rellena cuando type == TRANSFER
        Long targetAccountId,

        @NotNull(message = "El tipo de movimiento es obligatorio (INCOME, EXPENSE, TRANSFER)")
        TransactionType type,

        @NotNull(message = "El importe es obligatorio")
        @Positive(message = "El importe debe ser mayor que cero")
        BigDecimal amount,

        @NotBlank(message = "La categoría es obligatoria")
        String category,

        String description,

        LocalDateTime transactionDate
) {}
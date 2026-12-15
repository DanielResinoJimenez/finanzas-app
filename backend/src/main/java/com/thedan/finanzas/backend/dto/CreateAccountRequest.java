package com.thedan.finanzas.backend.dto;

import com.thedan.finanzas.backend.model.AccountType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigDecimal;

public record CreateAccountRequest(
        @NotBlank(message = "El nombre de la cuenta es obligatorio")
        String name,

        @NotNull(message = "El tipo de cuenta es obligatorio (CASH, BANK, SAVINGS)")
        AccountType type,

        @NotNull(message = "El saldo inicial es obligatorio")
        @PositiveOrZero(message = "El saldo inicial no puede ser negativo")
        BigDecimal initialBalance
) {}
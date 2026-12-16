package com.thedan.finanzas.backend.controller;

import com.thedan.finanzas.backend.dto.CreateTransactionRequest;
import com.thedan.finanzas.backend.dto.TransactionResponse;
import com.thedan.finanzas.backend.service.FinanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/transactions")
@RequiredArgsConstructor
public class TransactionController {

    private final FinanceService financeService;

    @GetMapping
    public List<TransactionResponse> listTransactions() {
        return financeService.getAllTransactions();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TransactionResponse createTransaction(@Valid @RequestBody CreateTransactionRequest request) {
        return financeService.registerTransaction(request);
    }

    @PutMapping("/{id}")
    public TransactionResponse updateTransaction(
            @PathVariable Long id,
            @Valid @RequestBody CreateTransactionRequest request) {
        return financeService.updateTransaction(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTransaction(@PathVariable Long id) {
        financeService.deleteTransaction(id);
    }
}
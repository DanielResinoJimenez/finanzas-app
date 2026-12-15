package com.thedan.finanzas.backend.controller;

import com.thedan.finanzas.backend.dto.AccountResponse;
import com.thedan.finanzas.backend.dto.CreateAccountRequest;
import com.thedan.finanzas.backend.service.FinanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {

    private final FinanceService financeService;

    @GetMapping
    public List<AccountResponse> listAccounts() {
        return financeService.getAllAccounts();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AccountResponse createAccount(@Valid @RequestBody CreateAccountRequest request) {
        return financeService.createAccount(request);
    }
}
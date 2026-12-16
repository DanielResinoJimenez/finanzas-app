package com.thedan.finanzas.backend.service;

import com.thedan.finanzas.backend.dto.*;
import com.thedan.finanzas.backend.model.*;
import com.thedan.finanzas.backend.repository.AccountRepository;
import com.thedan.finanzas.backend.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class FinanceService {

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;

    @Transactional(readOnly = true)
    public List<AccountResponse> getAllAccounts() {
        return accountRepository.findAll().stream()
                .map(AccountResponse::fromEntity)
                .toList();
    }

    @Transactional
    public AccountResponse createAccount(CreateAccountRequest request) {
        Account account = Account.builder()
                .name(request.name())
                .type(request.type())
                .balance(request.initialBalance())
                .build();

        return AccountResponse.fromEntity(accountRepository.save(account));
    }

    @Transactional(readOnly = true)
    public List<TransactionResponse> getAllTransactions() {
        return transactionRepository.findAllByOrderByTransactionDateDesc().stream()
                .map(TransactionResponse::fromEntity)
                .toList();
    }

    @Transactional
    public TransactionResponse registerTransaction(CreateTransactionRequest request) {
        Account sourceAccount = accountRepository.findById(request.accountId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cuenta origen no encontrada"));

        BigDecimal amount = request.amount();
        LocalDateTime date = request.transactionDate() != null ? request.transactionDate() : LocalDateTime.now();

        switch (request.type()) {
            case INCOME -> sourceAccount.setBalance(sourceAccount.getBalance().add(amount));

            case EXPENSE -> {
                if (sourceAccount.getBalance().compareTo(amount) < 0) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Saldo insuficiente en " + sourceAccount.getName());
                }
                sourceAccount.setBalance(sourceAccount.getBalance().subtract(amount));
            }

            case TRANSFER -> {
                if (request.targetAccountId() == null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Debes indicar la cuenta destino (targetAccountId) para un traspaso");
                }
                if (request.accountId().equals(request.targetAccountId())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La cuenta origen y destino no pueden ser la misma");
                }
                Account targetAccount = accountRepository.findById(request.targetAccountId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cuenta destino no encontrada"));

                if (sourceAccount.getBalance().compareTo(amount) < 0) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Saldo insuficiente en " + sourceAccount.getName());
                }

                sourceAccount.setBalance(sourceAccount.getBalance().subtract(amount));
                targetAccount.setBalance(targetAccount.getBalance().add(amount));
                accountRepository.save(targetAccount);

                Transaction incomingTransfer = Transaction.builder()
                        .account(targetAccount)
                        .type(TransactionType.INCOME)
                        .amount(amount)
                        .category(request.category())
                        .description("Traspaso desde " + sourceAccount.getName() +
                                (request.description() != null ? " - " + request.description() : ""))
                        .transactionDate(date)
                        .build();
                transactionRepository.save(incomingTransfer);
            }
        }

        accountRepository.save(sourceAccount);

        Transaction transaction = Transaction.builder()
                .account(sourceAccount)
                .type(request.type())
                .amount(amount)
                .category(request.category())
                .description(request.description())
                .transactionDate(date)
                .build();

        return TransactionResponse.fromEntity(transactionRepository.save(transaction));
    }

    @Transactional
    public TransactionResponse updateTransaction(Long id, CreateTransactionRequest request) {
        Transaction existing = transactionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Movimiento no encontrado"));

        // 1. Revertir el impacto económico del movimiento original en su cuenta
        Account oldAccount = existing.getAccount();
        revertBalanceEffect(oldAccount, existing.getType(), existing.getAmount());
        accountRepository.save(oldAccount);

        // 2. Validar y aplicar el nuevo estado
        Account newAccount = accountRepository.findById(request.accountId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cuenta no encontrada"));

        BigDecimal newAmount = request.amount();
        TransactionType newType = request.type();

        if (newType == TransactionType.EXPENSE || newType == TransactionType.TRANSFER) {
            if (newAccount.getBalance().compareTo(newAmount) < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Saldo insuficiente en " + newAccount.getName());
            }
            newAccount.setBalance(newAccount.getBalance().subtract(newAmount));
        } else if (newType == TransactionType.INCOME) {
            newAccount.setBalance(newAccount.getBalance().add(newAmount));
        }

        accountRepository.save(newAccount);

        existing.setAccount(newAccount);
        existing.setType(newType);
        existing.setAmount(newAmount);
        existing.setCategory(request.category());
        existing.setDescription(request.description());
        if (request.transactionDate() != null) {
            existing.setTransactionDate(request.transactionDate());
        }

        return TransactionResponse.fromEntity(transactionRepository.save(existing));
    }

    @Transactional
    public void deleteTransaction(Long id) {
        Transaction existing = transactionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Movimiento no encontrado"));

        Account account = existing.getAccount();
        revertBalanceEffect(account, existing.getType(), existing.getAmount());
        accountRepository.save(account);

        transactionRepository.delete(existing);
    }

    private void revertBalanceEffect(Account account, TransactionType type, BigDecimal amount) {
        if (type == TransactionType.INCOME) {
            account.setBalance(account.getBalance().subtract(amount));
        } else {
            // Tanto EXPENSE como TRANSFER restaron saldo de la cuenta origen al crearse
            account.setBalance(account.getBalance().add(amount));
        }
    }
}
package com.thedan.finanzas.backend.repository;

import com.thedan.finanzas.backend.model.Account;
import com.thedan.finanzas.backend.model.AccountType;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AccountRepository extends JpaRepository<Account, Long> {
    List<Account> findByType(AccountType type);
}
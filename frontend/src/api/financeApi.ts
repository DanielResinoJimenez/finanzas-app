export type AccountType = 'CASH' | 'BANK' | 'SAVINGS';
export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';

export interface Account {
  id: number;
  name: string;
  type: AccountType;
  balance: number;
  currency: string;
  createdAt: string;
}

export interface Transaction {
  id: number;
  accountId: number;
  accountName: string;
  type: TransactionType;
  amount: number;
  category: string;
  description?: string;
  transactionDate: string;
}

export interface CreateAccountPayload {
  name: string;
  type: AccountType;
  initialBalance: number;
}

export interface CreateTransactionPayload {
  accountId: number;
  targetAccountId?: number;
  type: TransactionType;
  amount: number;
  category: string;
  description?: string;
  transactionDate?: string;
}

const API_BASE = import.meta.env.VITE_API_URL || '';
const AUTH_STORAGE_KEY = 'finanzas_auth_token';

export const authStorage = {
  getToken: () => localStorage.getItem(AUTH_STORAGE_KEY),
  saveCredentials: (user: string, pass: string) => {
    const token = btoa(`${user}:${pass}`);
    localStorage.setItem(AUTH_STORAGE_KEY, token);
  },
  clear: () => localStorage.removeItem(AUTH_STORAGE_KEY),
};

function getHeaders(): HeadersInit {
  const token = authStorage.getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    authStorage.clear();
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Error en la petición');
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json();
}

export const financeApi = {
  async getAccounts(): Promise<Account[]> {
    const res = await fetch(`${API_BASE}/api/accounts`, { headers: getHeaders() });
    return handleResponse<Account[]>(res);
  },

  async createAccount(payload: CreateAccountPayload): Promise<Account> {
    const res = await fetch(`${API_BASE}/api/accounts`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    return handleResponse<Account>(res);
  },

  async getTransactions(): Promise<Transaction[]> {
    const res = await fetch(`${API_BASE}/api/transactions`, { headers: getHeaders() });
    return handleResponse<Transaction[]>(res);
  },

  async createTransaction(payload: CreateTransactionPayload): Promise<Transaction> {
    const res = await fetch(`${API_BASE}/api/transactions`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    return handleResponse<Transaction>(res);
  },

  async updateTransaction(id: number, payload: CreateTransactionPayload): Promise<Transaction> {
    const res = await fetch(`${API_BASE}/api/transactions/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    return handleResponse<Transaction>(res);
  },

  async deleteTransaction(id: number): Promise<void> {
    const res = await fetch(`${API_BASE}/api/transactions/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse<void>(res);
  },
};
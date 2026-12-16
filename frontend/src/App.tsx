import { useEffect, useState } from 'react';
import {
  Wallet,
  Landmark,
  PiggyBank,
  LogOut,
  Lock,
  PlusCircle,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  X,
  Filter,
} from 'lucide-react';
import {
  financeApi,
  authStorage,
  type Account,
  type AccountType,
  type Transaction,
  type TransactionType,
} from './api/financeApi';
import './App.css';

const CACHE_ACCOUNTS_KEY = 'finanzas_cache_accounts';
const CACHE_TXS_KEY = 'finanzas_cache_txs';

function toDatetimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!!authStorage.getToken());
  const [loginUser, setLoginUser] = useState('dresinoj');
  const [loginPass, setLoginPass] = useState('');

  // Carga instantánea desde caché local mientras sincroniza con el servidor
  const [accounts, setAccounts] = useState<Account[]>(() => {
    try {
      const cached = localStorage.getItem(CACHE_ACCOUNTS_KEY);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const cached = localStorage.getItem(CACHE_TXS_KEY);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filtro activo por cuenta (null = mostrar todas)
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);

  // Estados de desplegables (minimizados por defecto)
  const [isTxOpen, setIsTxOpen] = useState(false);
  const [isAccOpen, setIsAccOpen] = useState(false);

  // Formulario de nueva cuenta
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('BANK');
  const [accBalance, setAccBalance] = useState('');

  // Formulario de crear / editar movimiento
  const [editingTxId, setEditingTxId] = useState<number | null>(null);
  const [txAccountId, setTxAccountId] = useState<number>(0);
  const [txTargetId, setTxTargetId] = useState<number>(0);
  const [txType, setTxType] = useState<TransactionType>('EXPENSE');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txDate, setTxDate] = useState('');

  const loadData = async () => {
    try {
      setIsSyncing(true);
      setError(null);
      const [accs, txs] = await Promise.all([
        financeApi.getAccounts(),
        financeApi.getTransactions(),
      ]);
      setAccounts(accs);
      setTransactions(txs);
      localStorage.setItem(CACHE_ACCOUNTS_KEY, JSON.stringify(accs));
      localStorage.setItem(CACHE_TXS_KEY, JSON.stringify(txs));

      if (accs.length > 0 && txAccountId === 0) {
        setTxAccountId(accs[0].id);
      }
    } catch (e: any) {
      if (e.message === 'UNAUTHORIZED') {
        setIsAuthenticated(false);
        setError('Usuario o contraseña incorrectos');
      } else {
        setError(e.message);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    authStorage.saveCredentials(loginUser, loginPass);
    setLoginPass('');
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    authStorage.clear();
    localStorage.removeItem(CACHE_ACCOUNTS_KEY);
    localStorage.removeItem(CACHE_TXS_KEY);
    setIsAuthenticated(false);
    setAccounts([]);
    setTransactions([]);
  };

  if (!isAuthenticated) {
    return (
      <div className="container" style={{ maxWidth: '400px', marginTop: '4rem' }}>
        <form className="card" onSubmit={handleLogin}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <Lock color="var(--primary)" size={20} />
            <h3>Acceso a Mis Finanzas</h3>
          </div>
          {error && <div className="error-box">{error}</div>}
          <input
            type="text"
            placeholder="Usuario"
            value={loginUser}
            onChange={(e) => setLoginUser(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Contraseña"
            value={loginPass}
            onChange={(e) => setLoginPass(e.target.value)}
            required
          />
          <button type="submit">Entrar</button>
        </form>
      </div>
    );
  }

  const totalBalance = accounts.reduce((sum, acc) => sum + Number(acc.balance), 0);

  const resetTxForm = () => {
    setEditingTxId(null);
    setTxType('EXPENSE');
    setTxAmount('');
    setTxCategory('');
    setTxDesc('');
    setTxDate('');
    setTxTargetId(0);
    if (accounts.length > 0) {
      setTxAccountId(selectedAccountId ?? accounts[0].id);
    }
  };

  const handleToggleAccountFilter = (accountId: number) => {
    setSelectedAccountId((prev) => {
      const next = prev === accountId ? null : accountId;
      if (next !== null && !editingTxId) {
        setTxAccountId(next);
      }
      return next;
    });
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await financeApi.createAccount({
        name: accName,
        type: accType,
        initialBalance: parseFloat(accBalance || '0'),
      });
      setAccName('');
      setAccBalance('');
      setIsAccOpen(false);
      await loadData();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const formattedDate = txDate
        ? txDate.length === 16
          ? `${txDate}:00`
          : txDate
        : undefined;

      const payload = {
        accountId: Number(txAccountId),
        targetAccountId: txType === 'TRANSFER' && !editingTxId ? Number(txTargetId) : undefined,
        type: txType,
        amount: parseFloat(txAmount),
        category: txCategory,
        description: txDesc || undefined,
        transactionDate: formattedDate,
      };

      if (editingTxId !== null) {
        await financeApi.updateTransaction(editingTxId, payload);
      } else {
        await financeApi.createTransaction(payload);
      }

      resetTxForm();
      setIsTxOpen(false);
      await loadData();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleStartEdit = (tx: Transaction) => {
    setEditingTxId(tx.id);
    setTxAccountId(tx.accountId);
    setTxType(tx.type);
    setTxAmount(String(tx.amount));
    setTxCategory(tx.category);
    setTxDesc(tx.description || '');
    setTxDate(toDatetimeLocalValue(tx.transactionDate));
    setIsTxOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteTransaction = async (tx: Transaction) => {
    const confirmed = window.confirm(
      `¿Eliminar "${tx.category}" (${Number(tx.amount).toLocaleString('es-ES', {
        style: 'currency',
        currency: 'EUR',
      })})? El saldo de la cuenta se recalculará automáticamente.`
    );
    if (!confirmed) return;

    try {
      await financeApi.deleteTransaction(tx.id);
      if (editingTxId === tx.id) {
        resetTxForm();
        setIsTxOpen(false);
      }
      await loadData();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const renderIcon = (type: AccountType) => {
    if (type === 'CASH') return <Wallet size={18} />;
    if (type === 'SAVINGS') return <PiggyBank size={18} />;
    return <Landmark size={18} />;
  };

  // Filtrado por cuenta seleccionada + orden cronológico descendente
  const visibleTransactions = [...transactions]
    .filter((tx) => (selectedAccountId === null ? true : tx.accountId === selectedAccountId))
    .sort((a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime());

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);

  return (
    <div className="container">
      <header>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <h2>Mis Finanzas</h2>
          {isSyncing && <span className="sync-dot" title="Sincronizando..." />}
        </div>
        <button
          onClick={handleLogout}
          className="btn-ghost"
        >
          <LogOut size={15} /> Salir
        </button>
      </header>

      {error && <div className="error-box">{error}</div>}

      <div className="total-banner">
        <span>Patrimonio Total Disponible</span>
        <h1>{totalBalance.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}</h1>
      </div>

      {/* Tarjetas de cuentas clickables para filtrar */}
      <div className="grid-accounts">
        {accounts.map((acc) => {
          const isSelected = selectedAccountId === acc.id;
          return (
            <div
              key={acc.id}
              onClick={() => handleToggleAccountFilter(acc.id)}
              className={`card account-card ${isSelected ? 'account-card-active' : ''}`}
              role="button"
              tabIndex={0}
            >
              <div className="card-header">
                <span>{acc.name}</span>
                {renderIcon(acc.type)}
              </div>
              <div className="balance">
                {Number(acc.balance).toLocaleString('es-ES', {
                  style: 'currency',
                  currency: acc.currency,
                })}
              </div>
              {isSelected && <small className="filter-badge">Filtrando esta cuenta</small>}
            </div>
          );
        })}
      </div>

      {/* Desplegables minimizados por defecto */}
      <div className="forms-grid">
        <div className="card accordion-card">
          <button
            type="button"
            className="accordion-header"
            onClick={() => {
              if (isTxOpen && editingTxId !== null) {
                resetTxForm();
              }
              setIsTxOpen((prev) => !prev);
            }}
          >
            <span className="accordion-title">
              <PlusCircle size={18} color="var(--primary)" />
              {editingTxId !== null ? 'Editando Movimiento' : 'Registrar Movimiento'}
            </span>
            {isTxOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {isTxOpen && (
            <form className="accordion-body" onSubmit={handleSaveTransaction}>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as TransactionType)}
              >
                <option value="EXPENSE">Gasto (-)</option>
                <option value="INCOME">Ingreso (+)</option>
                {editingTxId === null && (
                  <option value="TRANSFER">Traspaso entre cuentas</option>
                )}
              </select>

              <select
                value={txAccountId}
                onChange={(e) => setTxAccountId(Number(e.target.value))}
                required
              >
                <option value={0} disabled>
                  Selecciona cuenta origen
                </option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({Number(a.balance).toFixed(2)} €)
                  </option>
                ))}
              </select>

              {txType === 'TRANSFER' && editingTxId === null && (
                <select
                  value={txTargetId}
                  onChange={(e) => setTxTargetId(Number(e.target.value))}
                  required
                >
                  <option value={0} disabled>
                    Selecciona cuenta destino
                  </option>
                  {accounts
                    .filter((a) => a.id !== txAccountId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              )}

              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="Importe (€)"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Categoría (Comida, Gasolina, Nómina...)"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Descripción (opcional)"
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
              />

              <div className="field-group">
                <label className="field-label">Fecha y hora (opcional, vacío = ahora)</label>
                <input
                  type="datetime-local"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="submit" style={{ flex: 1 }}>
                  {editingTxId !== null ? 'Guardar Cambios' : 'Guardar Movimiento'}
                </button>
                {editingTxId !== null && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      resetTxForm();
                      setIsTxOpen(false);
                    }}
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          )}
        </div>

        <div className="card accordion-card">
          <button
            type="button"
            className="accordion-header"
            onClick={() => setIsAccOpen((prev) => !prev)}
          >
            <span className="accordion-title">
              <PlusCircle size={18} color="var(--green)" />
              Nueva Cuenta / Cartera
            </span>
            {isAccOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {isAccOpen && (
            <form className="accordion-body" onSubmit={handleCreateAccount}>
              <input
                type="text"
                placeholder="Nombre (Ej. Banco Principal, Ahorros)"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                required
              />
              <select
                value={accType}
                onChange={(e) => setAccType(e.target.value as AccountType)}
              >
                <option value="CASH">Efectivo (CASH)</option>
                <option value="BANK">Cuenta Bancaria (BANK)</option>
                <option value="SAVINGS">Ahorros (SAVINGS)</option>
              </select>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Saldo inicial (€)"
                value={accBalance}
                onChange={(e) => setAccBalance(e.target.value)}
                required
              />
              <button type="submit">Añadir Cuenta</button>
            </form>
          )}
        </div>
      </div>

      {/* Cabecera de movimientos con indicador de filtro activo */}
      <div className="tx-section-header">
        <h3>
          {selectedAccount
            ? `Movimientos · ${selectedAccount.name}`
            : 'Últimos Movimientos'}
        </h3>
        {selectedAccount && (
          <button
            type="button"
            className="btn-clear-filter"
            onClick={() => setSelectedAccountId(null)}
          >
            <Filter size={13} /> Ver todas <X size={13} />
          </button>
        )}
      </div>

      <div className="tx-list">
        {visibleTransactions.length === 0 ? (
          <div className="empty-state">No hay movimientos registrados en esta vista.</div>
        ) : (
          visibleTransactions.map((tx) => (
            <div key={tx.id} className="tx-item">
              <div className="tx-meta">
                <strong>
                  {tx.category} {tx.description ? `· ${tx.description}` : ''}
                </strong>
                <small>
                  {tx.accountName} ·{' '}
                  {new Date(tx.transactionDate).toLocaleString('es-ES', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </small>
              </div>

              <div className="tx-right">
                <div
                  className={
                    tx.type === 'INCOME'
                      ? 'amount-income'
                      : tx.type === 'EXPENSE'
                      ? 'amount-expense'
                      : 'amount-transfer'
                  }
                >
                  {tx.type === 'INCOME' ? '+' : '-'}
                  {Number(tx.amount).toLocaleString('es-ES', {
                    style: 'currency',
                    currency: 'EUR',
                  })}
                </div>

                <div className="tx-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    title="Editar movimiento"
                    onClick={() => handleStartEdit(tx)}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-danger"
                    title="Eliminar movimiento"
                    onClick={() => handleDeleteTransaction(tx)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default App;
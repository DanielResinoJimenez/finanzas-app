import { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  Landmark,
  PiggyBank,
  LogOut,
  Lock,
  PlusCircle,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  X,
  Filter,
  CalendarDays,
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
const CUSTOM_BUDGET_KEY = 'finanzas_monthly_budget_override';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function toDatetimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toDayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatEur(value: number): string {
  return value.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!!authStorage.getToken());
  const [loginUser, setLoginUser] = useState('dresinoj');
  const [loginPass, setLoginPass] = useState('');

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

  // Filtros y vistas
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
  const [summaryScope, setSummaryScope] = useState<'MONTH' | 'YEAR' | 'ALL'>('MONTH');

  // Presupuesto manual opcional para la barra de nómina
  const [customBudget, setCustomBudget] = useState<number | null>(() => {
    const saved = localStorage.getItem(CUSTOM_BUDGET_KEY);
    return saved ? Number(saved) : null;
  });
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  // Calendario anual
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  // Selección múltiple de movimientos para sumatorio rápido
  const [selectedTxIds, setSelectedTxIds] = useState<number[]>([]);

  // Desplegables de formularios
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

  // Cálculos de Nómina / Mes actual
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const monthlyStats = useMemo(() => {
    let nominaIncome = 0;
    let totalMonthIncome = 0;
    let totalMonthExpense = 0;

    transactions.forEach((tx) => {
      const d = new Date(tx.transactionDate);
      if (d.getMonth() !== currentMonth || d.getFullYear() !== currentYear) return;

      const amt = Number(tx.amount);
      if (tx.type === 'INCOME') {
        totalMonthIncome += amt;
        const cat = tx.category.toLowerCase();
        if (cat.includes('nomina') || cat.includes('nómina') || cat.includes('sueldo')) {
          nominaIncome += amt;
        }
      } else if (tx.type === 'EXPENSE') {
        totalMonthExpense += amt;
      }
    });

    const baseBudget = customBudget && customBudget > 0
      ? customBudget
      : nominaIncome > 0
      ? nominaIncome
      : totalMonthIncome;

    const spentPercent = baseBudget > 0 ? Math.min(100, (totalMonthExpense / baseBudget) * 100) : 0;
    const remaining = baseBudget - totalMonthExpense;
    const saved = totalMonthIncome - totalMonthExpense;

    return {
      nominaIncome,
      totalMonthIncome,
      totalMonthExpense,
      baseBudget,
      spentPercent,
      remaining,
      saved,
    };
  }, [transactions, currentMonth, currentYear, customBudget]);

  // Sumatorio global / anual / mensual (respetando filtro de cuenta si hay uno)
  const summaryStats = useMemo(() => {
    let income = 0;
    let expense = 0;

    transactions.forEach((tx) => {
      if (selectedAccountId !== null && tx.accountId !== selectedAccountId) return;
      const d = new Date(tx.transactionDate);
      if (summaryScope === 'MONTH' && (d.getMonth() !== currentMonth || d.getFullYear() !== currentYear)) {
        return;
      }
      if (summaryScope === 'YEAR' && d.getFullYear() !== currentYear) {
        return;
      }

      const amt = Number(tx.amount);
      if (tx.type === 'INCOME') income += amt;
      else if (tx.type === 'EXPENSE') expense += amt;
    });

    return {
      income,
      expense,
      net: income - expense,
    };
  }, [transactions, selectedAccountId, summaryScope, currentMonth, currentYear]);

  const toggleSelectTx = (id: number) => {
    setSelectedTxIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedTxSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    transactions.forEach((tx) => {
      if (!selectedTxIds.includes(tx.id)) return;
      const amt = Number(tx.amount);
      if (tx.type === 'INCOME') income += amt;
      else expense += amt;
    });
    return {
      count: selectedTxIds.length,
      income,
      expense,
      net: income - expense,
    };
  }, [transactions, selectedTxIds]);

  // Mapa de movimientos por día para el calendario anual
  const dayMap = useMemo(() => {
    const map: Record<string, { hasIncome: boolean; hasExpense: boolean; txs: Transaction[] }> = {};

    transactions.forEach((tx) => {
      if (tx.type === 'TRANSFER') return; // En el calendario solo marcamos ingresos y gastos reales
      const d = new Date(tx.transactionDate);
      if (d.getFullYear() !== calendarYear) return;
      const key = toDayKey(d);
      if (!map[key]) {
        map[key] = { hasIncome: false, hasExpense: false, txs: [] };
      }
      if (tx.type === 'INCOME') map[key].hasIncome = true;
      if (tx.type === 'EXPENSE') map[key].hasExpense = true;
      map[key].txs.push(tx);
    });

    return map;
  }, [transactions, calendarYear]);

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

  const handleSaveCustomBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(budgetInput);
    if (!Number.isNaN(val) && val > 0) {
      setCustomBudget(val);
      localStorage.setItem(CUSTOM_BUDGET_KEY, String(val));
    } else {
      setCustomBudget(null);
      localStorage.removeItem(CUSTOM_BUDGET_KEY);
    }
    setIsEditingBudget(false);
  };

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
      `¿Eliminar "${tx.category}" (${formatEur(Number(tx.amount))})? El saldo de la cuenta se recalculará automáticamente.`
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

  const visibleTransactions = [...transactions]
    .filter((tx) => (selectedAccountId === null ? true : tx.accountId === selectedAccountId))
    .sort((a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime());

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
  const selectedDayData = selectedDayKey ? dayMap[selectedDayKey] : null;

  const progressColorClass =
    monthlyStats.spentPercent >= 85
      ? 'progress-danger'
      : monthlyStats.spentPercent >= 60
      ? 'progress-warning'
      : 'progress-safe';

  return (
    <div className="container">
      <header>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <h2>Mis Finanzas</h2>
          {isSyncing && <span className="sync-dot" title="Sincronizando..." />}
        </div>
        <button onClick={handleLogout} className="btn-ghost">
          <LogOut size={15} /> Salir
        </button>
      </header>

      {error && <div className="error-box">{error}</div>}

      <div className="total-banner">
        <span>Patrimonio Total Disponible</span>
        <h1>{formatEur(totalBalance)}</h1>
      </div>

      {/* BARRA DE PROGRESO DE NÓMINA / PRESUPUESTO DEL MES */}
      <div className="card budget-card">
        <div className="budget-header">
          <div>
            <h3>Control de Nómina · {MONTH_NAMES[currentMonth]}</h3>
            <small className="muted-text">
              {customBudget
                ? 'Presupuesto manual fijado'
                : monthlyStats.nominaIncome > 0
                ? 'Calculado desde tu ingreso de Nómina'
                : 'Calculado desde tus ingresos del mes'}
            </small>
          </div>
          <button
            type="button"
            className="icon-btn"
            title="Fijar presupuesto manual"
            onClick={() => {
              setBudgetInput(customBudget ? String(customBudget) : '');
              setIsEditingBudget((prev) => !prev);
            }}
          >
            <Pencil size={14} />
          </button>
        </div>

        {isEditingBudget && (
          <form className="budget-edit-row" onSubmit={handleSaveCustomBudget}>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="Ej. 1500 (vacío = automático)"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
            />
            <button type="submit">Aplicar</button>
          </form>
        )}

        <div className="progress-track">
          <div
            className={`progress-fill ${progressColorClass}`}
            style={{ width: `${monthlyStats.spentPercent}%` }}
          />
        </div>

        <div className="budget-stats">
          <div>
            <small>Disponible mes</small>
            <strong className={monthlyStats.remaining >= 0 ? 'amount-income' : 'amount-expense'}>
              {formatEur(monthlyStats.remaining)}
            </strong>
          </div>
          <div>
            <small>Gastado ({monthlyStats.spentPercent.toFixed(0)}%)</small>
            <strong className="amount-expense">{formatEur(monthlyStats.totalMonthExpense)}</strong>
          </div>
          <div>
            <small>Ahorrado mes</small>
            <strong className={monthlyStats.saved >= 0 ? 'amount-income' : 'amount-expense'}>
              {formatEur(monthlyStats.saved)}
            </strong>
          </div>
        </div>
      </div>

      {/* SUMATORIO (INGRESOS - GASTOS) */}
      <div className="card summary-card">
        <div className="summary-header">
          <h3>Sumatorio de Movimientos</h3>
          <div className="scope-pills">
            {(['MONTH', 'YEAR', 'ALL'] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                className={`scope-pill ${summaryScope === scope ? 'scope-pill-active' : ''}`}
                onClick={() => setSummaryScope(scope)}
              >
                {scope === 'MONTH' ? 'Mes' : scope === 'YEAR' ? 'Año' : 'Todo'}
              </button>
            ))}
          </div>
        </div>
        <div className="summary-grid">
          <div className="summary-box">
            <small>Ingresos (+)</small>
            <strong className="amount-income">{formatEur(summaryStats.income)}</strong>
          </div>
          <div className="summary-box">
            <small>Gastos (-)</small>
            <strong className="amount-expense">{formatEur(summaryStats.expense)}</strong>
          </div>
          <div className="summary-box">
            <small>Balance Neto</small>
            <strong className={summaryStats.net >= 0 ? 'amount-income' : 'amount-expense'}>
              {summaryStats.net >= 0 ? '+' : ''}
              {formatEur(summaryStats.net)}
            </strong>
          </div>
        </div>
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
              <div className="balance">{formatEur(Number(acc.balance))}</div>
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

      {/* CALENDARIO ANUAL DESPLEGABLE */}
      <div className="card accordion-card" style={{ marginBottom: '1.75rem' }}>
        <button
          type="button"
          className="accordion-header"
          onClick={() => setIsCalendarOpen((prev) => !prev)}
        >
          <span className="accordion-title">
            <CalendarDays size={18} color="var(--amber)" />
            Calendario Anual ({calendarYear})
          </span>
          {isCalendarOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {isCalendarOpen && (
          <div className="accordion-body">
            <div className="calendar-controls">
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setCalendarYear((y) => y - 1);
                  setSelectedDayKey(null);
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <strong>{calendarYear}</strong>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setCalendarYear((y) => y + 1);
                  setSelectedDayKey(null);
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="calendar-legend">
              <span><i className="legend-dot dot-income" /> Ingresos</span>
              <span><i className="legend-dot dot-expense" /> Gastos</span>
              <span><i className="legend-dot dot-both" /> Ambos</span>
            </div>

            <div className="calendar-year-grid">
              {MONTH_NAMES.map((monthName, monthIndex) => {
                const daysInMonth = new Date(calendarYear, monthIndex + 1, 0).getDate();
                const firstDayJs = new Date(calendarYear, monthIndex, 1).getDay();
                const leadingBlanks = (firstDayJs + 6) % 7; // Lunes = 0

                return (
                  <div key={monthName} className="calendar-month">
                    <div className="calendar-month-title">{monthName}</div>
                    <div className="calendar-weekdays">
                      {WEEKDAYS.map((wd) => (
                        <span key={wd}>{wd}</span>
                      ))}
                    </div>
                    <div className="calendar-days">
                      {Array.from({ length: leadingBlanks }).map((_, i) => (
                        <span key={`blank-${i}`} className="calendar-day-blank" />
                      ))}
                      {Array.from({ length: daysInMonth }).map((_, dayIdx) => {
                        const dayNum = dayIdx + 1;
                        const key = `${calendarYear}-${String(monthIndex + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                        const info = dayMap[key];
                        let cls = 'calendar-day';
                        if (info?.hasIncome && info?.hasExpense) cls += ' day-both';
                        else if (info?.hasIncome) cls += ' day-income';
                        else if (info?.hasExpense) cls += ' day-expense';
                        if (selectedDayKey === key) cls += ' day-selected';

                        return (
                          <button
                            key={key}
                            type="button"
                            className={cls}
                            onClick={() => setSelectedDayKey((prev) => (prev === key ? null : key))}
                          >
                            {dayNum}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedDayKey && (
              <div className="calendar-day-detail">
                <div className="calendar-detail-header">
                  <strong>Movimientos del {selectedDayKey.split('-').reverse().join('/')}</strong>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setSelectedDayKey(null)}
                  >
                    <X size={14} />
                  </button>
                </div>
                {!selectedDayData || selectedDayData.txs.length === 0 ? (
                  <small className="muted-text">No hubo ingresos ni gastos registrados ese día.</small>
                ) : (
                  <div className="tx-list" style={{ marginTop: '0.5rem' }}>
                    {selectedDayData.txs.map((tx) => (
                      <div key={tx.id} className="tx-item">
                        <div className="tx-meta">
                          <strong>{tx.category} {tx.description ? `· ${tx.description}` : ''}</strong>
                          <small>{tx.accountName}</small>
                        </div>
                        <div className={tx.type === 'INCOME' ? 'amount-income' : 'amount-expense'}>
                          {tx.type === 'INCOME' ? '+' : '-'}
                          {formatEur(Number(tx.amount))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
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
          visibleTransactions.map((tx) => {
            const isSelected = selectedTxIds.includes(tx.id);
            return (
              <div
                key={tx.id}
                className={`tx-item tx-item-selectable ${isSelected ? 'tx-item-selected' : ''}`}
                onClick={() => toggleSelectTx(tx.id)}
              >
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
                    {formatEur(Number(tx.amount))}
                  </div>

                  <div className="tx-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Editar movimiento"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartEdit(tx);
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      title="Eliminar movimiento"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteTransaction(tx);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      {selectedTxSummary.count > 0 && (
        <div className="selection-bar">
          <div className="selection-info">
            <span className="selection-count">
              {selectedTxSummary.count}{' '}
              {selectedTxSummary.count === 1 ? 'seleccionado' : 'seleccionados'}
            </span>
            <strong
              className={
                selectedTxSummary.net >= 0 ? 'amount-income' : 'amount-expense'
              }
            >
              Total: {selectedTxSummary.net >= 0 ? '+' : ''}
              {formatEur(selectedTxSummary.net)}
            </strong>
            {(selectedTxSummary.income > 0 && selectedTxSummary.expense > 0) && (
              <small className="selection-breakdown">
                +{formatEur(selectedTxSummary.income)} / -{formatEur(selectedTxSummary.expense)}
              </small>
            )}
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setSelectedTxIds([])}
          >
            <X size={15} /> Limpiar
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
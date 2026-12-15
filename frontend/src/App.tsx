import { useEffect, useState } from 'react';
import { Wallet, Landmark, PiggyBank, LogOut, Lock } from 'lucide-react';
import {
  financeApi,
  authStorage,
  type Account,
  type AccountType,
  type Transaction,
  type TransactionType,
} from './api/financeApi';
import './App.css';

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!!authStorage.getToken());
  const [loginUser, setLoginUser] = useState('thedan');
  const [loginPass, setLoginPass] = useState('');

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('BANK');
  const [accBalance, setAccBalance] = useState('');

  const [txAccountId, setTxAccountId] = useState<number>(0);
  const [txTargetId, setTxTargetId] = useState<number>(0);
  const [txType, setTxType] = useState<TransactionType>('EXPENSE');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('');
  const [txDesc, setTxDesc] = useState('');

  const loadData = async () => {
    try {
      setError(null);
      const [accs, txs] = await Promise.all([
        financeApi.getAccounts(),
        financeApi.getTransactions(),
      ]);
      setAccounts(accs);
      setTransactions(txs);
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
    setIsAuthenticated(false);
    setAccounts([]);
    setTransactions([]);
  };

  if (!isAuthenticated) {
    return (
      <div className="container" style={{ maxWidth: '400px', marginTop: '4rem' }}>
        <form className="card" onSubmit={handleLogin}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <Lock color="var(--primary)" size={20}/>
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
      await loadData();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await financeApi.createTransaction({
        accountId: Number(txAccountId),
        targetAccountId: txType === 'TRANSFER' ? Number(txTargetId) : undefined,
        type: txType,
        amount: parseFloat(txAmount),
        category: txCategory,
        description: txDesc || undefined,
      });
      setTxAmount('');
      setTxCategory('');
      setTxDesc('');
      await loadData();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const renderIcon = (type: AccountType) => {
    if (type === 'CASH') return <Wallet size="{18}"/>;
    if (type === 'SAVINGS') return <PiggyBank size="{18}"/>;
    return <Landmark size="{18}"/>;
  };

  return (
    <div className="container">
      <header>
        <h2>Mis Finanzas</h2>
        <button
          onClick={handleLogout}
          style={{ background: 'transparent', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.75rem', fontSize: '0.85rem' }}
        >
          <LogOut size={15}/> Salir
        </button>
      </header>

      {error && <div className="error-box">{error}</div>}

      <div className="total-banner">
        <span>Patrimonio Total Disponible</span>
        <h1>{totalBalance.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}</h1>
      </div>

      <div className="grid-accounts">
        {accounts.map((acc) => (
          <div key={acc.id} className="card">
            <div className="card-header">
              <span>{acc.name}</span>
              {renderIcon(acc.type)}
            </div>
            <div className="balance">
              {Number(acc.balance).toLocaleString('es-ES', { style: 'currency', currency: acc.currency })}
            </div>
          </div>
        ))}
      </div>

      <div className="forms-grid">
        <form className="card" onSubmit={handleCreateTransaction}>
          <h3>Registrar Movimiento</h3>
          <select value={txType} onChange={(e) => setTxType(e.target.value as TransactionType)}>
            <option value="EXPENSE">Gasto (-)</option>
            <option value="INCOME">Ingreso (+)</option>
            <option value="TRANSFER">Traspaso entre cuentas</option>
          </select>

          <select value={txAccountId} onChange={(e) => setTxAccountId(Number(e.target.value))} required>
            <option value={0} disabled>Selecciona cuenta origen</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name} ({a.balance} €)</option>
            ))}
          </select>

          {txType === 'TRANSFER' && (
            <select value={txTargetId} onChange={(e) => setTxTargetId(Number(e.target.value))} required>
              <option value={0} disabled>Selecciona cuenta destino</option>
              {accounts.filter((a) => a.id !== txAccountId).map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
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
          <button type="submit">Guardar Movimiento</button>
        </form>

        <form className="card" onSubmit={handleCreateAccount}>
          <h3>Nueva Cuenta / Cartera</h3>
          <input
            type="text"
            placeholder="Nombre (Ej. Banco Principal, Ahorros)"
            value={accName}
            onChange={(e) => setAccName(e.target.value)}
            required
          />
          <select value={accType} onChange={(e) => setAccType(e.target.value as AccountType)}>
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
      </div>

      <h3 style={{ marginBottom: '0.85rem' }}>Últimos Movimientos</h3>
      <div className="tx-list">
        {transactions.map((tx) => (
          <div key={tx.id} className="tx-item">
            <div className="tx-meta">
              <strong>{tx.category} {tx.description ? `· ${tx.description}` : ''}</strong>
              <small>{tx.accountName} · {new Date(tx.transactionDate).toLocaleDateString('es-ES')}</small>
            </div>
            <div className={
              tx.type === 'INCOME' ? 'amount-income' :
              tx.type === 'EXPENSE' ? 'amount-expense' : 'amount-transfer'
            }>
              {tx.type === 'INCOME' ? '+' : '-'}
              {Number(tx.amount).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
// All monetary values are stored as integer cents to avoid floating-point errors.
// Use money() to format cents to a display string, and toCents()/fromCents() to convert.

export type ID = string;

export type AccountType =
  | "checking"
  | "savings"
  | "cash"
  | "credit"
  | "loan"
  | "investment"
  | "retirement"
  | "asset"
  | "liability";

export interface BalanceSnapshot {
  id: ID;
  date: string; // ISO date
  balance: number; // cents
  note?: string;
  source: "manual" | "reconciliation" | "adjustment";
  createdAt: string;
}

export interface Account {
  id: ID;
  name: string;
  institution: string;
  type: AccountType;
  openingBalance: number; // cents
  currentBalance: number; // cents
  balanceAsOf: string; // ISO date
  includeInNetWorth: boolean;
  active: boolean;
  balanceHistory?: BalanceSnapshot[]; // chronological balance snapshots
  // Per-account minimum cash reserve (cents). When set, the affordability
  // simulator and the dashboard's Safe-to-Spend figure use this instead of the
  // global `preferences.cashBufferTarget`.
  minReserve?: number;
  createdAt: string;
  updatedAt: string;
}

export type IncomeStatus = "expected" | "received" | "overdue" | "canceled";
export type Frequency =
  | "one-time"
  | "weekly"
  | "biweekly"
  | "semimonthly"
  | "monthly"
  | "quarterly"
  | "annual"
  | "irregular";

export interface IncomeRecord {
  id: ID;
  source: string;
  category: string;
  grossAmount: number; // cents
  taxesWithheld: number; // cents
  otherDeductions: number; // cents
  expectedDate: string; // ISO date
  actualDate: string | null;
  frequency: Frequency;
  accountId: ID | null;
  status: IncomeStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseCategory {
  id: ID;
  name: string;
  group: string;
  color: string;
  essential: boolean;
}

export interface ExpenseSplit {
  categoryId: ID;
  amount: number; // cents
  label?: string;
}

export interface Expense {
  id: ID;
  name: string;
  amount: number; // cents
  date: string; // ISO date
  merchant: string;
  categoryId: ID;
  subcategory: string;
  accountId: ID | null;
  paymentMethod: string;
  recurring: boolean;
  recurringFrequency?: Frequency; // cadence for recurring expenses (defaults to monthly)
  essential: boolean;
  notes: string;
  billId?: string | null; // linked Bill id when this expense was auto-created from a bill
  // Household budgets: which household member this spending belongs to.
  // Omitted/null counts as household spending with no member attributed.
  memberId?: ID | null;
  receiptUrl?: string | null; // Cloud storage URL when a receipt image is attached
  receiptPath?: string | null; // object path in the receipts bucket
  splits?: ExpenseSplit[] | null; // category splits (amounts sum to expense amount)
  createdAt: string;
  updatedAt: string;
}

export type BudgetStatus = "under" | "approaching" | "at" | "over" | "none";

export interface BudgetLine {
  categoryId: ID;
  amount: number; // cents
}

export interface Budget {
  id: ID;
  year: number;
  month: number; // 0-11
  method: "zero-based" | "50-30-20" | "custom";
  lines: BudgetLine[];
  rollover: boolean;
  // Household budgets: the person this budget belongs to. Omitted/null means
  // the shared household budget (everyone's spending counts toward it).
  memberId?: ID | null;
  createdAt: string;
  updatedAt: string;
}

// A person in the household whose spending can be tracked separately from the
// shared household budget (e.g. "Austin", "Dakota", "Emma").
export interface HouseholdMember {
  id: ID;
  name: string;
  color: string; // hex accent color
  createdAt: string;
  updatedAt: string;
}

export type BillStatus = "upcoming" | "due-soon" | "due-today" | "overdue" | "paid" | "skipped";

export interface Bill {
  id: ID;
  name: string;
  payee: string;
  amountDue: number; // cents
  dueDate: string; // ISO date (next occurrence)
  frequency: Frequency;
  categoryId: ID | null;
  accountId: ID | null;
  autopay: boolean;
  minimumPayment: number; // cents
  status: BillStatus;
  paidDate?: string | null; // ISO date the bill was paid (set when confirmed from the ledger)
  reminderDays: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface BillPayment {
  id: ID;
  billId: ID;
  amount: number; // cents
  date: string;
  expenseId: ID | null; // linked expense to prevent double counting
  createdAt: string;
}

export type DebtType =
  "credit-card" | "personal-loan" | "auto-loan" | "student-loan" | "medical" | "tax-debt" | "other";

export interface Debt {
  id: ID;
  creditor: string;
  nickname: string;
  type: DebtType;
  originalBalance: number; // cents
  currentBalance: number; // cents
  apr: number; // percentage, e.g. 18.99
  minimumPayment: number; // cents
  dueDate: string; // ISO date
  termMonths: number;
  frequency: Frequency;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface DebtPayment {
  id: ID;
  debtId: ID;
  amount: number; // cents
  principal: number; // cents
  interest: number; // cents
  date: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: ID;
  name: string;
  targetAmount: number; // cents
  currentAmount: number; // cents (allocated)
  heldAmount: number; // cents (actually held in account)
  targetDate: string;
  monthlyContribution: number; // cents
  accountId: ID | null;
  priority: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsContribution {
  id: ID;
  goalId: ID;
  amount: number; // cents
  date: string;
  createdAt: string;
}

export interface TaxPayment {
  id: ID;
  year: number;
  amount: number; // cents
  type: "federal" | "state" | "quarterly";
  date: string;
  createdAt: string;
}

export interface Transfer {
  id: ID;
  fromAccountId: ID;
  toAccountId: ID;
  amount: number; // cents
  date: string;
  notes: string;
  createdAt: string;
}

/**
 * A refund or reversal — money returned for a prior transaction (a returned
 * purchase, a bill credit, a reversed fee, a partial refund). It is a
 * positive delta (money in) on the receiving account and can optionally
 * link back to the original expense it reverses so reports can net it out.
 */
export type RefundKind = "refund" | "reversal" | "credit";

export interface Refund {
  id: ID;
  description: string;
  amount: number; // cents (positive — money returned)
  date: string; // ISO date
  accountId: ID | null; // account receiving the refund
  categoryId: ID | null; // optional category (used to net against spending)
  kind: RefundKind;
  billType?: string | null; // free-text custom bill/credit type label (e.g. "Statement Credit")
  linkedExpenseId: ID | null; // original expense this reverses, if any
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionFavorite {
  id: ID;
  kind: "income" | "expense" | "transfer" | "bill" | "debt";
  label: string;
  amount: number; // cents
  categoryId?: ID | null;
  accountId?: ID | null;
  toAccountId?: ID | null; // for transfers
  source?: string; // income source name
  category?: string; // income category label
  essential?: boolean; // expense essential flag
  notes?: string;
  createdAt: string;
}

export interface UserPreferences {
  currency: string;
  timezone: string;
  firstDayOfWeek: number; // 0 Sun, 1 Mon
  budgetMethod: "zero-based" | "50-30-20" | "custom";
  theme: "light" | "dark";
  taxReservePercent: number;
  stateTaxReservePercent: number;
  cashBufferTarget: number; // cents
  emergencyFundMonths: number;
  warningThreshold: number; // percent for "approaching"
  notificationsEnabled?: boolean; // browser push notifications for time-sensitive alerts
}

export interface SpendingAlertLimit {
  categoryId: string;
  limit: number; // cents per month
}

export interface DashboardCardConfig {
  id: string;
  visible: boolean;
}

export interface FinanceState {
  accounts: Account[];
  income: IncomeRecord[];
  expenses: Expense[];
  categories: ExpenseCategory[];
  budgets: Budget[];
  bills: Bill[];
  billPayments: BillPayment[];
  debts: Debt[];
  debtPayments: DebtPayment[];
  goals: SavingsGoal[];
  savingsContributions: SavingsContribution[];
  taxPayments: TaxPayment[];
  transfers: Transfer[];
  refunds: Refund[];
  preferences: UserPreferences;
  demoMode: boolean;
  // Ledger-only: ids of ledger entries the user has marked "confirmed".
  // Only confirmed entries affect the running balance.
  confirmedLedgerIds?: string[];
  // Deletion tombstones: record id -> ISO timestamp of the delete. The cloud
  // merge uses these to tell "this device deleted it" apart from "this device
  // never saw it", so a stale device's save can no longer silently drop
  // records another device just added.
  deletedIds?: Record<string, string>;
  // Ledger confirmation bookkeeping: when each id was confirmed / unconfirmed.
  // Lets the cloud merge UNION confirmations across devices (a confirm made on
  // the web is never wiped by a phone's save) while still letting a newer
  // unconfirm win.
  confirmedAt?: Record<string, string>;
  unconfirmedIds?: Record<string, string>;
  // Ledger-only: free-form notes attached to a derived ledger entry, keyed by
  // the stable ledger entry id (e.g. "income-<id>", "bill-<id>").
  ledgerNotes?: Record<string, string>;
  // Ledger-only: user-defined tags attached to a derived ledger entry.
  ledgerTags?: Record<string, string[]>;
  // Per-category monthly spending alert limits (independent of budgets).
  spendingAlerts?: SpendingAlertLimit[];
  // Dashboard card visibility/order customization.
  dashboardCards?: DashboardCardConfig[];
  // Named ledger filter combinations the user saved ("Unconfirmed bills").
  savedLedgerViews?: SavedLedgerView[];
  // Starred/repeatable transactions for quick re-entry.
  favorites?: TransactionFavorite[];
  // Onboarding: true once the user has dismissed the setup wizard.
  setupWizardSeen?: boolean;
  // Reusable transaction templates for one-click re-entry.
  templates?: TransactionTemplate[];
  // Kids allowance: children (under 18), their chore lists with pay amounts,
  // and a history of allowance payouts.
  kids?: Kid[];
  chores?: Chore[];
  allowancePayments?: AllowancePayment[];
  // Greenlight sync: records of money loaded to each kid's Greenlight card,
  // for reconciling earned allowance vs. actually loaded funds.
  greenlightLoads?: GreenlightLoad[];
  // Household budgets: local roster of people whose spending is tracked
  // separately from the shared household budget. Expenses carry a `memberId`
  // pointing at one of these, and a budget may be scoped to one member.
  householdMembers?: HouseholdMember[];
  // Member-scoped budgets live here (NOT in `budgets`, which holds the single
  // shared household budget per month) so app-wide reports stay correct.
  memberBudgets?: Budget[];
  // "Can I Afford It?" — saved purchase simulations the user kept for later
  // comparison. Purely a record of the inputs + the verdict at save time.
  affordabilityScenarios?: AffordabilityScenario[];
  // Dashboard reporting preferences: the default forecast window, the account
  // the reporting cards scope to, and the period filter last used.
  dashboardPrefs?: DashboardPrefs;
  // Financial insight alerts the user has dismissed (by stable insight id).
  dismissedInsightIds?: string[];
  // Monthly close ritual: one record per month the user has worked on, holding
  // the steps they ticked off, the close timestamp, and the amount swept to
  // savings. `id` is "YYYY-MM" so the cloud merge can reconcile it per month.
  monthlyCloses?: MonthlyCloseRecord[];
}

/**
 * A month-end close. Only the user's own acknowledgements and the close stamp
 * are stored — the checklist's other steps are recomputed from live data.
 */
export interface MonthlyCloseRecord {
  id: string; // "YYYY-MM"
  year: number;
  month: number; // 0-11
  acknowledged: string[]; // CloseStepId values the user ticked off
  closedAt: string | null; // ISO timestamp when the month was closed
  sweptAmount: number; // cents moved to savings at close
  note: string;
  updatedAt: string;
}

/**
 * A named ledger filter combination. `account` is an account id or "all";
 * `types` holds LedgerType values; `from`/`to` are ISO dates or "" for
 * unbounded. Stored on FinanceState so saved views sync across devices.
 */
export interface SavedLedgerView {
  id: string;
  name: string;
  account: string;
  types: string[];
  confirm: "all" | "confirmed" | "unconfirmed";
  search: string;
  from: string;
  to: string;
  view: "detail" | "compact" | "grouped" | "simulation";
  createdAt: string;
}

export interface DashboardPrefs {
  period?: string; // DashboardPeriod value
  // Custom reporting range (ISO dates) — only used when period === "custom".
  customFrom?: string;
  customTo?: string;
  accountId?: string | null; // null / "all" = every account
  forecastDays?: number; // 7 | 14 | 30 | 60 | 90
  // Dashboard-wide minimum cash reserve override (cents). When omitted the
  // global cashBufferTarget / per-account reserve is used.
  minReserve?: number | null;
  // Stable ids of dashboard alerts the user dismissed.
  dismissedAlerts?: string[];
  // Widget ids hidden from the dashboard.
  hidden?: string[];
  // Widget ids in the user's preferred order.
  order?: string[];
  // Alert tuning: multiplier over the 3-month average that counts as "high".
  highSpendMultiplier?: number;
}

export type AffordabilityStatus =
  "affordable" | "caution" | "not-recommended" | "insufficient-info";

export interface AffordabilityScenario {
  id: ID;
  name: string;
  amount: number; // cents
  date: string; // ISO planned purchase date
  accountId: ID | null;
  categoryId: ID | null;
  recurring: boolean;
  frequency: Frequency;
  minReserve: number; // cents
  horizonDays: number;
  status: AffordabilityStatus;
  createdAt: string;
}

export interface GreenlightLoad {
  id: ID;
  kidId: ID;
  amount: number; // cents loaded to the Greenlight card
  date: string; // ISO date
  note?: string;
  createdAt: string;
}

export interface Kid {
  id: ID;
  name: string;
  birthdate: string; // ISO date — used to compute age (under 18)
  color: string; // hex accent color for the kid's avatar/cards
  createdAt: string;
  updatedAt: string;
}

export type ChoreStatus = "pending" | "done";

export interface Chore {
  id: ID;
  kidId: ID;
  name: string;
  payAmount: number; // cents earned for completing this chore
  // Cadence: how often the chore resets to pending.
  // "one-time" stays done once completed; the rest reset on their schedule.
  cadence: "one-time" | "daily" | "weekly" | "monthly";
  status: ChoreStatus;
  lastCompletedAt: string | null; // ISO timestamp when last marked done
  // Due date for the current cycle (for weekly/monthly chores).
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AllowancePayment {
  id: ID;
  kidId: ID;
  amount: number; // cents paid out
  date: string; // ISO date
  // Optional comma-separated list of chore ids that were paid out.
  choreIds?: string[];
  note?: string;
  createdAt: string;
}

export interface TransactionTemplate {
  id: ID;
  name: string;
  kind: "income" | "expense" | "transfer";
  amount: number; // cents
  description: string;
  categoryId?: ID | null;
  accountId?: ID | null;
  toAccountId?: ID | null; // transfers
  source?: string; // income source
  createdAt: string;
}

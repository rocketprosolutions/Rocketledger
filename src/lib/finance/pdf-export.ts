// PDF export helpers — build downloadable PDF reports using jsPDF +
// jspdf-autotable. All money values are integer cents; we format them as
// dollars in the PDF. These run client-side only (called from event
// handlers / button clicks), so jsPDF is safe to import here.
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { money } from "./money";

type Money = number; // cents

function fmt(cents: Money): string {
  return money(cents);
}

interface ReportMeta {
  title: string;
  subtitle?: string;
}

function header(doc: jsPDF, meta: ReportMeta) {
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text("RocketLedger", 14, 18);

  doc.setFontSize(13);
  doc.setTextColor(30, 41, 59);
  doc.text(meta.title, 14, 28);

  if (meta.subtitle) {
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(meta.subtitle, 14, 35);
  }

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated ${new Date().toLocaleString()}`, doc.internal.pageSize.getWidth() - 14, 18, {
    align: "right",
  });
}

function footer(doc: jsPDF) {
  const pages = doc.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`RocketLedger · Page ${i} of ${pages}`, w / 2, h - 8, {
      align: "center",
    });
  }
}

function save(doc: jsPDF, filename: string) {
  doc.save(filename);
}

export interface AnnualReportData {
  year: number;
  totalIncome: Money;
  totalSpending: Money;
  netCashFlow: Money;
  debtReduction: Money;
  savingsContrib: Money;
  netWorth: Money;
  upcomingBills: Money;
  overdueBills: Money;
  months: { label: string; income: Money; expenses: Money; net: Money }[];
  topCategories: { name: string; amount: Money }[];
}

export function exportAnnualReportPdf(data: AnnualReportData) {
  const doc = new jsPDF();
  header(doc, {
    title: "Annual Financial Summary",
    subtitle: `Fiscal year ${data.year}`,
  });

  autoTable(doc, {
    startY: 42,
    head: [["Summary", "Amount"]],
    body: [
      ["Total annual income", fmt(data.totalIncome)],
      ["Total annual spending", fmt(data.totalSpending)],
      ["Net cash flow", fmt(data.netCashFlow)],
      ["Debt paid down", fmt(data.debtReduction)],
      ["Savings contributions", fmt(data.savingsContrib)],
      ["Net worth", fmt(data.netWorth)],
      ["Upcoming bill obligations", fmt(data.upcomingBills)],
      ["Overdue bills", fmt(data.overdueBills)],
    ],
    theme: "striped",
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
  });

  autoTable(doc, {
    // @ts-expect-error lastAutoTable is added by the plugin at runtime
    startY: (doc.lastAutoTable?.finalY ?? 42) + 10,
    head: [["Month", "Income", "Expenses", "Net"]],
    body: data.months.map((m) => [m.label, fmt(m.income), fmt(m.expenses), fmt(m.net)]),
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    styles: { fontSize: 9, cellPadding: 2.5 },
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
    },
  });

  if (data.topCategories.length) {
    autoTable(doc, {
      // @ts-expect-error lastAutoTable is added by the plugin at runtime
      startY: (doc.lastAutoTable?.finalY ?? 42) + 10,
      head: [["Top Spending Categories", "Amount"]],
      body: data.topCategories.map((c) => [c.name, fmt(c.amount)]),
      theme: "striped",
      headStyles: { fillColor: [37, 99, 235], textColor: 255 },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: { 1: { halign: "right" } },
    });
  }

  footer(doc);
  save(doc, `rocketledger-annual-report-${data.year}.pdf`);
}

export interface BillsReportData {
  year: number;
  upcoming: Money;
  overdue: Money;
  paidThisYear: Money;
  annualized: Money;
  bills: {
    name: string;
    payee: string;
    amountDue: Money;
    dueDate: string;
    frequency: string;
    status: string;
    annualized: Money;
  }[];
}

export function exportBillsReportPdf(data: BillsReportData) {
  const doc = new jsPDF();
  header(doc, {
    title: "Bills Report",
    subtitle: `Year ${data.year}`,
  });

  autoTable(doc, {
    startY: 42,
    head: [["Summary", "Amount"]],
    body: [
      ["Upcoming (30 days)", fmt(data.upcoming)],
      ["Overdue", fmt(data.overdue)],
      ["Paid this year", fmt(data.paidThisYear)],
      ["Annualized bill load", fmt(data.annualized)],
    ],
    theme: "striped",
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
  });

  autoTable(doc, {
    // @ts-expect-error lastAutoTable is added by the plugin at runtime
    startY: (doc.lastAutoTable?.finalY ?? 42) + 10,
    head: [["Bill", "Payee", "Due", "Frequency", "Status", "Amount", "Annualized"]],
    body: data.bills.map((b) => [
      b.name,
      b.payee || "—",
      b.dueDate,
      b.frequency,
      b.status,
      fmt(b.amountDue),
      fmt(b.annualized),
    ]),
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    styles: { fontSize: 8, cellPadding: 2 },
    columnStyles: {
      5: { halign: "right" },
      6: { halign: "right" },
    },
  });

  footer(doc);
  save(doc, `rocketledger-bills-report-${data.year}.pdf`);
}

export interface LedgerReportData {
  confirmedBalance: Money;
  projectedBalance: Money;
  totalIn: Money;
  totalOut: Money;
  net: Money;
  rows: {
    date: string;
    type: string;
    description: string;
    account: string;
    in: Money;
    out: Money;
    confirmed: boolean;
    running: Money | null;
  }[];
}

export function exportLedgerPdf(data: LedgerReportData) {
  const doc = new jsPDF({ orientation: "landscape" });
  header(doc, {
    title: "Transaction Ledger",
    subtitle: `${data.rows.length} transactions`,
  });

  autoTable(doc, {
    startY: 42,
    head: [["Summary", "Amount"]],
    body: [
      ["Confirmed balance", fmt(data.confirmedBalance)],
      ["Projected balance", fmt(data.projectedBalance)],
      ["Total inflow", fmt(data.totalIn)],
      ["Total outflow", fmt(data.totalOut)],
      ["Net movement", fmt(data.net)],
    ],
    theme: "striped",
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
  });

  autoTable(doc, {
    // @ts-expect-error lastAutoTable is added by the plugin at runtime
    startY: (doc.lastAutoTable?.finalY ?? 42) + 10,
    head: [["Date", "Type", "Description", "Account", "In", "Out", "Confirmed", "Running Bal."]],
    body: data.rows.map((r) => [
      r.date,
      r.type,
      r.description,
      r.account || "—",
      r.in ? fmt(r.in) : "",
      r.out ? fmt(r.out) : "",
      r.confirmed ? "Yes" : "No",
      r.running !== null ? fmt(r.running) : "",
    ]),
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    styles: { fontSize: 8, cellPadding: 2 },
    columnStyles: {
      4: { halign: "right" },
      5: { halign: "right" },
      7: { halign: "right" },
    },
  });

  footer(doc);
  save(doc, `rocketledger-ledger-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export interface NetWorthReportData {
  assets: Money;
  liabilities: Money;
  netWorth: Money;
  accounts: { name: string; type: string; balance: Money }[];
  debts: { name: string; type: string; balance: Money; apr: number }[];
}

export function exportNetWorthPdf(data: NetWorthReportData) {
  const doc = new jsPDF();
  header(doc, {
    title: "Net Worth Statement",
    subtitle: `As of ${new Date().toLocaleDateString()}`,
  });

  autoTable(doc, {
    startY: 42,
    head: [["Summary", "Amount"]],
    body: [
      ["Total assets", fmt(data.assets)],
      ["Total liabilities", fmt(data.liabilities)],
      ["Net worth", fmt(data.netWorth)],
    ],
    theme: "striped",
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
  });

  autoTable(doc, {
    // @ts-expect-error lastAutoTable is added by the plugin at runtime
    startY: (doc.lastAutoTable?.finalY ?? 42) + 10,
    head: [["Assets — Account", "Type", "Balance"]],
    body: data.accounts.map((a) => [a.name, a.type, fmt(a.balance)]),
    theme: "grid",
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    styles: { fontSize: 9, cellPadding: 2.5 },
    columnStyles: { 2: { halign: "right" } },
  });

  if (data.debts.length) {
    autoTable(doc, {
      // @ts-expect-error lastAutoTable is added by the plugin at runtime
      startY: (doc.lastAutoTable?.finalY ?? 42) + 10,
      head: [["Liabilities — Debt", "Type", "Balance", "APR %"]],
      body: data.debts.map((d) => [d.name, d.type, fmt(d.balance), String(d.apr)]),
      theme: "grid",
      headStyles: { fillColor: [220, 38, 38], textColor: 255 },
      styles: { fontSize: 9, cellPadding: 2.5 },
      columnStyles: {
        2: { halign: "right" },
        3: { halign: "right" },
      },
    });
  }

  footer(doc);
  save(doc, `rocketledger-net-worth-${new Date().toISOString().slice(0, 10)}.pdf`);
}

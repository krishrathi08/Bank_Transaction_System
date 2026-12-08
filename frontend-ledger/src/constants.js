export const defaultAuthForm = {
  name: "",
  email: "",
  password: ""
};

export const defaultPaymentForm = {
  type: "TRANSFER",
  fromAccount: "",
  toAccount: "",
  amount: "",
  note: ""
};

export const defaultBeneficiaryForm = {
  accountId: "",
  nickname: "",
  bankName: "Ledger Bank"
};

export const defaultScheduleForm = {
  fromAccount: "",
  toAccount: "",
  amount: "",
  note: "",
  frequency: "ONCE",
  nextRunAt: ""
};

export const navItems = [
  { id: "overview", label: "Overview", accent: "Command center", code: "01" },
  { id: "accounts", label: "Accounts", accent: "Portfolio", code: "02" },
  { id: "payments", label: "Payments", accent: "Movement", code: "03" },
  { id: "beneficiaries", label: "Beneficiaries", accent: "Trusted payees", code: "04" },
  { id: "schedules", label: "Schedules", accent: "Automation", code: "05" },
  { id: "statements", label: "Statements", accent: "Passbook", code: "06" },
  { id: "reports", label: "Reports", accent: "Exports", code: "07" }
];

import { formatCurrency, formatDate } from "../utils/format";

export default function PaymentsScreen({
  accounts,
  actionLoading,
  filterEndDate,
  filterMaxAmount,
  filterMinAmount,
  filterStartDate,
  filtersVisible,
  handlePaymentSubmit,
  loadTransactions,
  paymentForm,
  setFilterEndDate,
  setFilterMaxAmount,
  setFilterMinAmount,
  setFilterStartDate,
  setFiltersVisible,
  setPaymentForm,
  transactions
}) {
  return (
    <section className="screen-grid">
      <div className="payment-mode-bar">
        {["TRANSFER", "DEPOSIT", "WITHDRAWAL"].map((type) => (
          <button
            className={paymentForm.type === type ? "active" : ""}
            key={type}
            onClick={() =>
              setPaymentForm((current) => ({
                ...current,
                type
              }))
            }
            type="button"
          >
            {type}
          </button>
        ))}
      </div>

      <div className="split-grid">
        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Payments</span>
              <h2>Initiate secure movement</h2>
            </div>
          </div>

          <form className="stack-form" onSubmit={handlePaymentSubmit}>
            <label>
              Source account
              <select
                value={paymentForm.fromAccount}
                onChange={(event) =>
                  setPaymentForm((current) => ({
                    ...current,
                    fromAccount: event.target.value
                  }))
                }
                required={paymentForm.type !== "DEPOSIT"}
              >
                <option value="">Select account</option>
                {accounts.map((account) => (
                  <option key={account._id} value={account._id}>
                    {account.nickname} | {account.accountNumber}
                  </option>
                ))}
              </select>
            </label>

            {paymentForm.type !== "WITHDRAWAL" ? (
              <label>
                Destination account
                <input
                  type="text"
                  value={paymentForm.toAccount}
                  onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      toAccount: event.target.value
                    }))
                  }
                  placeholder="Paste destination account ID"
                  required
                />
              </label>
            ) : null}

            <label>
              Amount
              <input
                min="1"
                step="0.01"
                type="number"
                value={paymentForm.amount}
                onChange={(event) =>
                  setPaymentForm((current) => ({
                    ...current,
                    amount: event.target.value
                  }))
                }
                placeholder="2500"
                required
              />
            </label>

            <label>
              Payment note
              <input
                type="text"
                value={paymentForm.note}
                onChange={(event) =>
                  setPaymentForm((current) => ({
                    ...current,
                    note: event.target.value
                  }))
                }
                placeholder="Rent, wallet load, withdrawal slip"
              />
            </label>

            <button className="primary-button" disabled={actionLoading} type="submit">
              {actionLoading ? "Processing..." : `Submit ${paymentForm.type.toLowerCase()}`}
            </button>
          </form>
        </article>

        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">History</span>
              <h2>Recent payment trail</h2>
            </div>
            <button
              className="ghost-button small"
              onClick={() => setFiltersVisible(!filtersVisible)}
              type="button"
            >
              {filtersVisible ? "Hide Filters" : "Show Filters"}
            </button>
          </div>

          {filtersVisible && (
            <div className="filters-panel" style={{
              marginBottom: "20px",
              padding: "20px",
              background: "rgba(18, 14, 29, 0.5)",
              border: "1px solid rgba(139, 92, 246, 0.15)",
              borderRadius: "14px",
              boxShadow: "inset 0 0 20px rgba(139, 92, 246, 0.05)"
            }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <label style={{ display: "grid", gap: "8px", color: "var(--text-2)", fontWeight: "600", fontSize: "0.85rem" }}>
                  Start Date
                  <input
                    type="date"
                    value={filterStartDate}
                    onChange={(e) => setFilterStartDate(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid rgba(139, 92, 246, 0.12)",
                      background: "rgba(18, 14, 29, 0.6)",
                      color: "#fff",
                      outline: "none"
                    }}
                  />
                </label>
                <label style={{ display: "grid", gap: "8px", color: "var(--text-2)", fontWeight: "600", fontSize: "0.85rem" }}>
                  End Date
                  <input
                    type="date"
                    value={filterEndDate}
                    onChange={(e) => setFilterEndDate(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid rgba(139, 92, 246, 0.12)",
                      background: "rgba(18, 14, 29, 0.6)",
                      color: "#fff",
                      outline: "none"
                    }}
                  />
                </label>
                <label style={{ display: "grid", gap: "8px", color: "var(--text-2)", fontWeight: "600", fontSize: "0.85rem" }}>
                  Min Amount (₹)
                  <input
                    type="number"
                    placeholder="Min"
                    value={filterMinAmount}
                    onChange={(e) => setFilterMinAmount(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid rgba(139, 92, 246, 0.12)",
                      background: "rgba(18, 14, 29, 0.6)",
                      color: "#fff",
                      outline: "none"
                    }}
                  />
                </label>
                <label style={{ display: "grid", gap: "8px", color: "var(--text-2)", fontWeight: "600", fontSize: "0.85rem" }}>
                  Max Amount (₹)
                  <input
                    type="number"
                    placeholder="Max"
                    value={filterMaxAmount}
                    onChange={(e) => setFilterMaxAmount(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid rgba(139, 92, 246, 0.12)",
                      background: "rgba(18, 14, 29, 0.6)",
                      color: "#fff",
                      outline: "none"
                    }}
                  />
                </label>
              </div>
              <div style={{ display: "flex", gap: "12px", marginTop: "16px" }}>
                <button
                  className="primary-button small"
                  onClick={() => loadTransactions()}
                  type="button"
                  style={{ padding: "8px 16px", fontSize: "0.85rem" }}
                >
                  Apply Filters
                </button>
                <button
                  className="ghost-button small"
                  onClick={() => {
                    setFilterStartDate("");
                    setFilterEndDate("");
                    setFilterMinAmount("");
                    setFilterMaxAmount("");
                    loadTransactions({ startDate: "", endDate: "", minAmount: "", maxAmount: "" });
                  }}
                  type="button"
                  style={{ padding: "8px 16px", fontSize: "0.85rem" }}
                >
                  Reset
                </button>
              </div>
            </div>
          )}

          <div className="table-list">
            {transactions.slice(0, 50).map((transaction) => (
              <div className="table-row" key={transaction._id}>
                <div>
                  <strong>{transaction.type}</strong>
                  <p>{transaction.note || formatDate(transaction.createdAt)}</p>
                </div>
                <div className="row-meta">
                  <span className={`status-chip ${transaction.status.toLowerCase()}`}>
                    {transaction.status}
                  </span>
                  {transaction.flagged ? <span className="status-chip flagged">Review</span> : null}
                  <strong>{formatCurrency(transaction.amount)}</strong>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}

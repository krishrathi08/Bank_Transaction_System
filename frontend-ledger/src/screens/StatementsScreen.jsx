import { formatCurrency, formatDate } from "../utils/format";

export default function StatementsScreen({
  accounts,
  actionLoading,
  handleExportPdfStatement,
  setStatementAccountId,
  statement,
  statementAccountId
}) {
  return (
    <section className="screen-grid">
      <article className="panel-card">
        <div className="section-heading" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <span className="eyebrow">Statements</span>
            <h2>Passbook and running balance</h2>
          </div>

          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            <select
              className="screen-select"
              value={statementAccountId}
              onChange={(event) => setStatementAccountId(event.target.value)}
              style={{ width: "auto" }}
            >
              <option value="">Select account</option>
              {accounts.map((account) => (
                <option key={account._id} value={account._id}>
                  {account.nickname} | {account.accountNumber}
                </option>
              ))}
            </select>
            {statementAccountId && (
              <button
                className="primary-button small"
                onClick={handleExportPdfStatement}
                disabled={actionLoading}
                type="button"
                style={{ padding: "10px 16px", fontSize: "0.9rem" }}
              >
                {actionLoading ? "Exporting..." : "Download PDF"}
              </button>
            )}
          </div>
        </div>

        <div className="statement-list">
          {statement.map((entry) => (
            <div className="statement-row" key={entry._id}>
              <div>
                <strong>{entry.type}</strong>
                <p>{entry.transaction?.note || formatDate(entry.transaction?.createdAt)}</p>
              </div>
              <div className="row-meta statement-meta">
                <strong>{formatCurrency(entry.amount)}</strong>
                <span>Running: {formatCurrency(entry.runningBalance)}</span>
              </div>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}

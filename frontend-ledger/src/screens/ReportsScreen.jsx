import { formatCurrency } from "../utils/format";

export default function ReportsScreen({
  handleExportReport,
  reportSummary
}) {
  const totalTypes = [
    { label: "Transfers", value: reportSummary.byType.TRANSFER || 0, tone: "transfer" },
    { label: "Deposits", value: reportSummary.byType.DEPOSIT || 0, tone: "deposit" },
    { label: "Withdrawals", value: reportSummary.byType.WITHDRAWAL || 0, tone: "withdrawal" }
  ];
  const maxVolume = Math.max(...totalTypes.map((item) => item.value), 1);

  return (
    <section className="screen-grid">
      <div className="metrics-grid">
        <article className="metric-card">
          <span>Transfers</span>
          <strong>{formatCurrency(reportSummary.byType.TRANSFER || 0)}</strong>
          <small>Total transfer flow</small>
        </article>
        <article className="metric-card">
          <span>Deposits</span>
          <strong>{formatCurrency(reportSummary.byType.DEPOSIT || 0)}</strong>
          <small>Funds moved into accounts</small>
        </article>
        <article className="metric-card">
          <span>Withdrawals</span>
          <strong>{formatCurrency(reportSummary.byType.WITHDRAWAL || 0)}</strong>
          <small>Funds moved out of accounts</small>
        </article>
        <article className="metric-card">
          <span>Flagged count</span>
          <strong>{reportSummary.flagged}</strong>
          <small>Risk events tracked</small>
        </article>
      </div>

      <div className="split-grid">
        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Flow Mix</span>
              <h2>Movement composition</h2>
            </div>
          </div>

          <div className="volume-bars">
            {totalTypes.map((item) => (
              <div className="volume-row" key={item.label}>
                <div className="volume-copy">
                  <strong>{item.label}</strong>
                  <span>{formatCurrency(item.value)}</span>
                </div>
                <div className="volume-track">
                  <div
                    className={`volume-fill ${item.tone}`}
                    style={{ width: `${Math.max((item.value / maxVolume) * 100, 8)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Exports</span>
              <h2>Compliance-ready report output</h2>
            </div>
            <button className="primary-button" onClick={handleExportReport} type="button">
              Export transactions CSV
            </button>
          </div>

          <div className="note-panel">
            <strong>Included in export</strong>
            <p>Type, status, amount, from and to account numbers, flag reasons, notes, and timestamps.</p>
          </div>
        </article>
      </div>
    </section>
  );
}

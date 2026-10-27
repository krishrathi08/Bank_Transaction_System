import { formatCurrency, formatDate } from "../utils/format";

export default function OverviewScreen({
  accounts,
  beneficiaries,
  fraudAlerts,
  reportSummary,
  schedules,
  setCurrentScreen,
  totalBalance,
  transactions
}) {
  return (
    <section className="screen-grid">
      <section className="spotlight-panel">
        <div className="spotlight-copy">
          <span className="eyebrow">Operations Pulse</span>
          <h2>Financial command center built for movement, control, and trust.</h2>
          <p>
            Track balances, monitor suspicious behavior, orchestrate customer payments,
            and keep every ledger movement visible from one premium workspace.
          </p>
          <div className="spotlight-actions">
            <button className="primary-button" onClick={() => setCurrentScreen("payments")} type="button">
              Launch payment desk
            </button>
            <button className="ghost-button" onClick={() => setCurrentScreen("reports")} type="button">
              Open reporting suite
            </button>
          </div>
        </div>
        <div className="spotlight-grid">
          <article>
            <span>Velocity</span>
            <strong>{transactions.length}</strong>
            <small>Tracked movements in dashboard memory</small>
          </article>
          <article>
            <span>Assurance</span>
            <strong>{fraudAlerts.length === 0 ? "Stable" : "Review"}</strong>
            <small>Risk watch status across customer activity</small>
          </article>
          <article>
            <span>Automation</span>
            <strong>{schedules.length}</strong>
            <small>Scheduled payment jobs waiting in queue</small>
          </article>
          <article>
            <span>Network</span>
            <strong>{beneficiaries.length}</strong>
            <small>Trusted external payees in your railbook</small>
          </article>
        </div>
      </section>

      <div className="metrics-grid">
        <article className="metric-card accent" style={{ position: "relative" }}>
          <span>Total balance</span>
          <strong style={{ position: "relative", zIndex: 2 }}>{formatCurrency(totalBalance)}</strong>
          <small>Across all active accounts</small>
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "48px", overflow: "hidden", pointerEvents: "none" }}>
            <svg width="100%" height="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
              <defs>
                <linearGradient id="glowGold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--gold)" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="var(--gold)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0,35 Q15,10 30,28 T60,8 T90,24 L100,20 L100,40 L0,40 Z"
                fill="url(#glowGold)"
              />
              <path
                d="M0,35 Q15,10 30,28 T60,8 T90,24 L100,20"
                fill="none"
                stroke="var(--gold)"
                strokeWidth="1.5"
                className="sparkline-glow-gold"
              />
              <circle cx="100" cy="20" r="2" fill="var(--gold)" className="sparkline-pulse-dot" />
            </svg>
          </div>
        </article>
        <article className="metric-card" style={{ position: "relative" }}>
          <span>Total accounts</span>
          <strong>{accounts.length}</strong>
          <small>Retail and settlement accounts</small>
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "36px", overflow: "hidden", pointerEvents: "none", opacity: 0.7 }}>
            <svg width="100%" height="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
              <path
                d="M0,32 L20,32 L40,16 L60,16 L80,8 L100,8"
                fill="none"
                stroke="var(--teal)"
                strokeWidth="1.5"
              />
            </svg>
          </div>
        </article>
        <article className="metric-card" style={{ position: "relative" }}>
          <span>Flagged alerts</span>
          <strong style={{ color: fraudAlerts.length > 0 ? "var(--rose)" : "inherit" }}>{fraudAlerts.length}</strong>
          <small>Transactions needing review</small>
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "36px", overflow: "hidden", pointerEvents: "none", opacity: 0.6 }}>
            <svg width="100%" height="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
              <path
                d="M0,38 L30,38 L50,15 L70,30 L100,5"
                fill="none"
                stroke="var(--rose)"
                strokeWidth="1.5"
              />
            </svg>
          </div>
        </article>
        <article className="metric-card" style={{ position: "relative" }}>
          <span>Total volume</span>
          <strong>{formatCurrency(reportSummary.totalVolume)}</strong>
          <small>All completed customer activity</small>
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "42px", overflow: "hidden", pointerEvents: "none" }}>
            <svg width="100%" height="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
              <defs>
                <linearGradient id="glowPurple" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--blue)" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="var(--blue)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0,30 Q20,8 40,25 T80,12 L100,18 L100,40 L0,40 Z"
                fill="url(#glowPurple)"
              />
              <path
                d="M0,30 Q20,8 40,25 T80,12 L100,18"
                fill="none"
                stroke="var(--blue)"
                strokeWidth="1.5"
                className="sparkline-glow"
              />
              <circle cx="100" cy="18" r="2" fill="var(--blue)" className="sparkline-pulse-dot" />
            </svg>
          </div>
        </article>
      </div>

      <div className="split-grid">
        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Recent Activity</span>
              <h2>Latest transactions</h2>
            </div>
          </div>
          <div className="table-list">
            {transactions.slice(0, 6).map((transaction) => (
              <div className="table-row" key={transaction._id}>
                <div>
                  <strong>{transaction.type}</strong>
                  <p>{transaction.note || "No payment note"}</p>
                </div>
                <div className="row-meta">
                  <span className={`status-chip ${transaction.status.toLowerCase()}`}>
                    {transaction.status}
                  </span>
                  <strong>{formatCurrency(transaction.amount)}</strong>
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Fraud Monitor</span>
              <h2>Flagged movements</h2>
            </div>
          </div>
          <div className="table-list">
            {fraudAlerts.length === 0 ? (
              <div className="empty-state compact">
                <p>No alerts right now.</p>
                <span>Your recent transfers look clean.</span>
              </div>
            ) : (
              fraudAlerts.slice(0, 5).map((alert) => (
                <div className="table-row" key={alert._id}>
                  <div>
                    <strong>{alert.flagReason}</strong>
                    <p>{formatDate(alert.createdAt)}</p>
                  </div>
                  <div className="row-meta">
                    <span className="status-chip flagged">Flagged</span>
                    <strong>{formatCurrency(alert.amount)}</strong>
                  </div>
                </div>
              ))
            )}
          </div>
        </article>
      </div>
    </section>
  );
}

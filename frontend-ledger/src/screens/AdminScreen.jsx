import { formatDate } from "../utils/format";

export default function AdminScreen({
  adminOverview,
  handleAccountStatusUpdate
}) {
  if (!adminOverview) {
    return (
      <section className="screen-grid">
        <article className="panel-card">
          <div className="empty-state compact">
            <p>Admin data is loading.</p>
            <span>Refresh the platform once your admin account is configured.</span>
          </div>
        </article>
      </section>
    );
  }

  return (
    <section className="screen-grid">
      <div className="metrics-grid">
        <article className="metric-card">
          <span>Total users</span>
          <strong>{adminOverview.metrics.totalUsers}</strong>
          <small>Platform customer count</small>
        </article>
        <article className="metric-card">
          <span>Total accounts</span>
          <strong>{adminOverview.metrics.totalAccounts}</strong>
          <small>Accounts across the product</small>
        </article>
        <article className="metric-card">
          <span>Total transactions</span>
          <strong>{adminOverview.metrics.totalTransactions}</strong>
          <small>All payment events</small>
        </article>
        <article className="metric-card">
          <span>Flagged</span>
          <strong>{adminOverview.metrics.flaggedTransactions}</strong>
          <small>Alerts requiring operator review</small>
        </article>
      </div>

      <div className="split-grid">
        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Users</span>
              <h2>Recent customer onboarding</h2>
            </div>
          </div>
          <div className="table-list">
            {adminOverview.recentUsers.map((user) => (
              <div className="table-row" key={user._id}>
                <div>
                  <strong>{user.name}</strong>
                  <p>{user.email}</p>
                </div>
                <div className="row-meta">
                  <span className="status-chip active">{user.role}</span>
                  <strong>{formatDate(user.createdAt)}</strong>
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Controls</span>
              <h2>Account status controls</h2>
            </div>
          </div>
          <div className="table-list">
            {adminOverview.accounts.map((account) => (
              <div className="table-row" key={account._id}>
                <div>
                  <strong>{account.user?.name}</strong>
                  <p>{account.accountNumber}</p>
                </div>
                <div className="row-meta">
                  <span className={`status-chip ${account.status.toLowerCase()}`}>{account.status}</span>
                  <button
                    className="ghost-button small"
                    onClick={() =>
                      handleAccountStatusUpdate(
                        account._id,
                        account.status === "ACTIVE" ? "FROZEN" : "ACTIVE"
                      )
                    }
                    type="button"
                  >
                    {account.status === "ACTIVE" ? "Freeze" : "Activate"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}

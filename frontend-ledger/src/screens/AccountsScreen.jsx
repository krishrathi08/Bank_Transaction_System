import { formatCurrency } from "../utils/format";

export default function AccountsScreen({
  accounts,
  actionLoading,
  balances,
  handleAccountStatusUpdate,
  handleCreateAccount,
  isAdmin
}) {
  return (
    <section className="screen-grid">
      <article className="panel-card">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Accounts</span>
            <h2>Portfolio accounts</h2>
          </div>
          <button className="primary-button" disabled={actionLoading} onClick={handleCreateAccount} type="button">
            Open new account
          </button>
        </div>

        <div className="account-grid">
          {accounts.map((account) => (
            <div className="cyber-card-wrapper" key={account._id}>
              <div className="cyber-card">
                <div className="cyber-card-contactless">
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
                
                <div className="cyber-card-row">
                  <div className="cyber-card-chip">
                    <div className="cyber-card-chip-line-x"></div>
                    <div className="cyber-card-chip-line-y"></div>
                  </div>
                  <span className={`status-chip ${account.status.toLowerCase()}`}>
                    {account.status}
                  </span>
                </div>

                <div className="cyber-card-info">
                  <div className="cyber-card-number">
                    {account.accountNumber ? account.accountNumber.match(/.{1,4}/g)?.join(" ") : "•••• •••• •••• ••••"}
                  </div>
                  
                  <div className="cyber-card-row">
                    <div>
                      <div className="cyber-card-label">Cardholder</div>
                      <div className="cyber-card-val">{account.nickname}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="cyber-card-label">Balance</div>
                      <div className="cyber-card-val" style={{ color: "var(--gold)", textShadow: "0 0 10px rgba(251, 191, 36, 0.25)" }}>
                        {formatCurrency(balances[account._id])}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {isAdmin ? (
                <div className="inline-actions" style={{ justifyContent: "center" }}>
                  <button
                    className="ghost-button small"
                    onClick={() => handleAccountStatusUpdate(account._id, "FROZEN")}
                    type="button"
                  >
                    Freeze
                  </button>
                  <button
                    className="ghost-button small"
                    onClick={() => handleAccountStatusUpdate(account._id, "ACTIVE")}
                    type="button"
                  >
                    Activate
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}

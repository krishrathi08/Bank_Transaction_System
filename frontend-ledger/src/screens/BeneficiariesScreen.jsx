export default function BeneficiariesScreen({
  actionLoading,
  applyBeneficiaryToPayment,
  beneficiaries,
  beneficiaryForm,
  handleAddBeneficiary,
  handleDeleteBeneficiary,
  setBeneficiaryForm
}) {
  return (
    <section className="screen-grid">
      <div className="split-grid">
        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Beneficiaries</span>
              <h2>Save trusted payees</h2>
            </div>
          </div>

          <form className="stack-form" onSubmit={handleAddBeneficiary}>
            <label>
              Destination account ID
              <input
                type="text"
                value={beneficiaryForm.accountId}
                onChange={(event) =>
                  setBeneficiaryForm((current) => ({
                    ...current,
                    accountId: event.target.value
                  }))
                }
                placeholder="Paste beneficiary account ID"
                required
              />
            </label>

            <label>
              Display name
              <input
                type="text"
                value={beneficiaryForm.nickname}
                onChange={(event) =>
                  setBeneficiaryForm((current) => ({
                    ...current,
                    nickname: event.target.value
                  }))
                }
                placeholder="Krish savings"
                required
              />
            </label>

            <label>
              Bank
              <input
                type="text"
                value={beneficiaryForm.bankName}
                onChange={(event) =>
                  setBeneficiaryForm((current) => ({
                    ...current,
                    bankName: event.target.value
                  }))
                }
              />
            </label>

            <button className="primary-button" disabled={actionLoading} type="submit">
              Save beneficiary
            </button>
          </form>
        </article>

        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Saved List</span>
              <h2>Trusted recipients</h2>
            </div>
          </div>

          <div className="table-list">
            {beneficiaries.length === 0 ? (
              <div className="empty-state compact">
                <p>No beneficiaries saved yet.</p>
                <span>Save payees to reduce manual transfer entry.</span>
              </div>
            ) : (
              beneficiaries.map((beneficiary) => (
                <div className="table-row" key={beneficiary._id}>
                  <div>
                    <strong>{beneficiary.nickname}</strong>
                    <p>{beneficiary.account?.accountNumber || beneficiary.account?._id}</p>
                  </div>
                  <div className="row-meta">
                    <button
                      className="ghost-button small"
                      onClick={() => applyBeneficiaryToPayment(beneficiary)}
                      type="button"
                    >
                      Pay
                    </button>
                    <button
                      className="ghost-button small"
                      onClick={() => handleDeleteBeneficiary(beneficiary._id)}
                      type="button"
                    >
                      Remove
                    </button>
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

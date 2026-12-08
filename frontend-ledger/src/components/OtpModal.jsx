export default function OtpModal({ code, error, loading, onChange, onCancel, onSubmit }) {
  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <span className="eyebrow">Security Verification</span>
        <h2>Enter Transfer OTP</h2>
        <p>A 6-digit confirmation code was sent to your registered email to approve this transfer.</p>

        <form onSubmit={onSubmit}>
          <input
            type="text"
            maxLength="6"
            value={code}
            onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
            placeholder="000000"
            className="otp-input-field"
            required
            autoFocus
          />
          {error ? <p className="error-text" style={{ color: "var(--rose)", marginTop: "12px", fontSize: "0.9rem" }}>{error}</p> : null}

          <div style={{ display: "flex", gap: "12px", marginTop: "24px" }}>
            <button className="primary-button" type="submit" disabled={loading} style={{ flex: 1 }}>
              {loading ? "Verifying..." : "Verify Code"}
            </button>
            <button className="ghost-button" type="button" onClick={onCancel} style={{ padding: "10px 16px" }}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AuthScreen({
  authForm,
  authLoading,
  authMessage,
  forgotEmail,
  googleClientId,
  googleMessage,
  googleReady,
  handleAuthSubmit,
  handleForgotPasswordSubmit,
  handleResetPasswordSubmit,
  mode,
  resetPassword,
  setAuthForm,
  setAuthMessage,
  setForgotEmail,
  setGoogleMessage,
  setMode,
  setResetPassword
}) {
  return (
    <main className="auth-shell">
      <div className="auth-noise auth-noise-left" />
      <div className="auth-noise auth-noise-right" />
      <section className="auth-hero">
        <div className="hero-badge-row">
          <div className="hero-logo">
            <span className="hero-logo-core">LB</span>
          </div>
          <span className="eyebrow">Ledger Bank Suite</span>
          <span className="floating-pill">Full Stack Banking Console</span>
        </div>
        <h1>Digital banking with cinematic polish and ledger-grade control.</h1>
        <p>
          A full-stack banking workspace for retail users, operators, and admins.
          Manage balances, beneficiaries, recurring payments, flagged activity,
          and reports from one secure platform.
        </p>

        <div className="hero-banner">
          <div>
            <span>Command architecture</span>
            <strong>Operations, risk, and customer flows in one unified surface.</strong>
          </div>
          <div className="hero-banner-stack">
            <span>Transfer engine</span>
            <span>Admin oversight</span>
            <span>Scheduled rails</span>
          </div>
        </div>

        <div className="hero-ticker">
          <span>Retail banking</span>
          <span>Ledger integrity</span>
          <span>Fraud visibility</span>
          <span>Role-based controls</span>
        </div>

        <div className="hero-points">
          <article>
            <strong>Controlled transfers</strong>
            <span>Ledger-backed debits and credits with fraud flags.</span>
          </article>
          <article>
            <strong>Beneficiary rails</strong>
            <span>Saved recipients, statements, schedules, and recurring flows.</span>
          </article>
          <article>
            <strong>Admin oversight</strong>
            <span>Role-based operations, account controls, and reporting.</span>
          </article>
        </div>
      </section>

      <section className="auth-card">
        {mode === "forgot-password" ? (
          <>
            <div className="panel-header">
              <span className="eyebrow">Security Recovery</span>
              <div className="mode-switch">
                <button className="active" type="button">Recovery</button>
              </div>
            </div>
            <form className="stack-form" onSubmit={handleForgotPasswordSubmit}>
              <label>
                Email Address
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(event) => setForgotEmail(event.target.value)}
                  placeholder="client@ledgerbank.com"
                  required
                />
              </label>
              <button className="primary-button" disabled={authLoading} type="submit">
                {authLoading ? "Sending Link..." : "Send Reset Link"}
              </button>
              <button
                className="ghost-button"
                onClick={() => { setMode("login"); setAuthMessage(""); }}
                type="button"
                style={{ marginTop: "8px" }}
              >
                Back to Login
              </button>
              {authMessage ? <p className="inline-message">{authMessage}</p> : null}
            </form>
          </>
        ) : mode === "reset-password" ? (
          <>
            <div className="panel-header">
              <span className="eyebrow">Security Reset</span>
              <div className="mode-switch">
                <button className="active" type="button">Reset</button>
              </div>
            </div>
            <form className="stack-form" onSubmit={handleResetPasswordSubmit}>
              <label>
                New Password
                <input
                  type="password"
                  minLength="6"
                  value={resetPassword}
                  onChange={(event) => setResetPassword(event.target.value)}
                  placeholder="Enter new secure password"
                  required
                />
                <span className="field-hint">Must contain at least 6 characters.</span>
              </label>
              <button className="primary-button" disabled={authLoading} type="submit">
                {authLoading ? "Updating..." : "Update Password"}
              </button>
              <button
                className="ghost-button"
                onClick={() => { setMode("login"); setAuthMessage(""); }}
                type="button"
                style={{ marginTop: "8px" }}
              >
                Cancel & Login
              </button>
              {authMessage ? <p className="inline-message">{authMessage}</p> : null}
            </form>
          </>
        ) : (
          <>
            <div className="panel-header">
              <span className="eyebrow">Client Access</span>
              <div className="mode-switch">
                <button
                  className={mode === "login" ? "active" : ""}
                  onClick={() => setMode("login")}
                  type="button"
                >
                  Login
                </button>
                <button
                  className={mode === "register" ? "active" : ""}
                  onClick={() => setMode("register")}
                  type="button"
                >
                  Register
                </button>
              </div>
            </div>

            <form className="stack-form" onSubmit={handleAuthSubmit}>
              {mode === "register" ? (
                <label>
                  Full name
                  <input
                    type="text"
                    value={authForm.name}
                    onChange={(event) =>
                      setAuthForm((current) => ({
                        ...current,
                        name: event.target.value
                      }))
                    }
                    placeholder="Krish Rathore"
                    required
                  />
                </label>
              ) : null}

              <label>
                Email
                <input
                  type="email"
                  value={authForm.email}
                  onChange={(event) =>
                    setAuthForm((current) => ({
                      ...current,
                      email: event.target.value
                    }))
                  }
                  placeholder="client@ledgerbank.com"
                  required
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  minLength="6"
                  value={authForm.password}
                  onChange={(event) =>
                    setAuthForm((current) => ({
                      ...current,
                      password: event.target.value
                    }))
                  }
                  placeholder="Enter secure password"
                  required
                />
                {mode === "register" ? (
                  <span className="field-hint">Password must contain at least 6 characters.</span>
                ) : null}
                {mode === "login" ? (
                  <div style={{ textAlign: "right", marginTop: "4px" }}>
                    <button
                      className="ghost-button small"
                      onClick={() => { setMode("forgot-password"); setAuthMessage(""); }}
                      type="button"
                      style={{ border: "none", background: "none", padding: 0, textDecoration: "underline", cursor: "pointer", fontSize: "0.85rem", color: "var(--text-3)" }}
                    >
                      Forgot Password?
                    </button>
                  </div>
                ) : null}
              </label>

              <button className="primary-button" disabled={authLoading} type="submit">
                {authLoading ? "Processing..." : mode === "register" ? "Create Profile" : "Access Platform"}
              </button>

              {authMessage ? <p className="inline-message">{authMessage}</p> : null}
            </form>

            <div className="auth-divider">
              <span>or continue with</span>
            </div>

            <div className="google-panel">
              <button
                className="google-fallback-button"
                onClick={() => {
                  if (!googleClientId) {
                    setGoogleMessage("Google sign-in is not configured on the server yet.");
                    return;
                  }

                  if (!googleReady) {
                    setGoogleMessage("Google sign-in is still loading. Give it a moment and try again.");
                  }
                }}
                type="button"
              >
                <span className="google-mark">G</span>
                Continue with Google
              </button>

              {googleClientId ? (
                <div className={`google-live-button ${googleReady ? "ready" : ""}`} id="google-signin-button" />
              ) : null}

              {googleMessage ? <p className="inline-message">{googleMessage}</p> : null}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

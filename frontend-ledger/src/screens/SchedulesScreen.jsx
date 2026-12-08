import { formatDate } from "../utils/format";

export default function SchedulesScreen({
  accounts,
  actionLoading,
  handleProcessSchedules,
  handleScheduleSubmit,
  handleUpdateScheduleStatus,
  scheduleForm,
  schedules,
  setScheduleForm
}) {
  return (
    <section className="screen-grid">
      <div className="split-grid">
        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Schedules</span>
              <h2>Future and recurring transfers</h2>
            </div>
          </div>

          <form className="stack-form" onSubmit={handleScheduleSubmit}>
            <label>
              Source account
              <select
                value={scheduleForm.fromAccount}
                onChange={(event) =>
                  setScheduleForm((current) => ({
                    ...current,
                    fromAccount: event.target.value
                  }))
                }
                required
              >
                <option value="">Select account</option>
                {accounts.map((account) => (
                  <option key={account._id} value={account._id}>
                    {account.nickname} | {account.accountNumber}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Destination account ID
              <input
                type="text"
                value={scheduleForm.toAccount}
                onChange={(event) =>
                  setScheduleForm((current) => ({
                    ...current,
                    toAccount: event.target.value
                  }))
                }
                required
              />
            </label>

            <label>
              Amount
              <input
                min="1"
                step="0.01"
                type="number"
                value={scheduleForm.amount}
                onChange={(event) =>
                  setScheduleForm((current) => ({
                    ...current,
                    amount: event.target.value
                  }))
                }
                required
              />
            </label>

            <label>
              Frequency
              <select
                value={scheduleForm.frequency}
                onChange={(event) =>
                  setScheduleForm((current) => ({
                    ...current,
                    frequency: event.target.value
                  }))
                }
              >
                <option value="ONCE">One-time</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </label>

            <label>
              Next run date
              <input
                type="datetime-local"
                value={scheduleForm.nextRunAt}
                onChange={(event) =>
                  setScheduleForm((current) => ({
                    ...current,
                    nextRunAt: event.target.value
                  }))
                }
                required
              />
            </label>

            <label>
              Note
              <input
                type="text"
                value={scheduleForm.note}
                onChange={(event) =>
                  setScheduleForm((current) => ({
                    ...current,
                    note: event.target.value
                  }))
                }
              />
            </label>

            <button className="primary-button" disabled={actionLoading} type="submit">
              Create schedule
            </button>
          </form>
        </article>

        <article className="panel-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Runbook</span>
              <h2>Upcoming payment jobs</h2>
            </div>
            <button className="ghost-button" onClick={handleProcessSchedules} type="button">
              Process due now
            </button>
          </div>

          <div className="table-list">
            {schedules.length === 0 ? (
              <div className="empty-state compact">
                <p>No payment schedules yet.</p>
                <span>Add future transfers or recurring payment rails here.</span>
              </div>
            ) : (
              schedules.map((schedule) => (
                <div className="table-row" key={schedule._id}>
                  <div>
                    <strong>{schedule.frequency}</strong>
                    <p>{formatDate(schedule.nextRunAt)}</p>
                  </div>
                  <div className="row-meta">
                    <span className={`status-chip ${schedule.status.toLowerCase()}`}>{schedule.status}</span>
                    <button
                      className="ghost-button small"
                      onClick={() =>
                        handleUpdateScheduleStatus(
                          schedule._id,
                          schedule.status === "PAUSED" ? "ACTIVE" : "PAUSED"
                        )
                      }
                      type="button"
                    >
                      {schedule.status === "PAUSED" ? "Resume" : "Pause"}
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

import { useState } from "react";

function Login({ onSignIn }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    if (!email.trim()) {
      setMessage("Enter an email address to continue.");
      return;
    }

    setStatus("loading");
    setMessage("");

    try {
      await onSignIn(email.trim());
      setStatus("sent");
      setMessage("Check your email for the secure login link.");
    } catch (error) {
      setStatus("error");
      setMessage(error.message || "Could not send the login link.");
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <p className="eyebrow">Secure planner</p>
        <h1>Smart Task Planner</h1>
        <p>
          Sign in with your email to sync your calendar, tasks, and upcoming email reminders.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            <span>Email address</span>
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              type="email"
              value={email}
            />
          </label>

          <button className="primary-btn" disabled={status === "loading"} type="submit">
            {status === "loading" ? "Sending link..." : "Send magic link"}
          </button>
        </form>

        {message ? <p className={`auth-message auth-message--${status}`}>{message}</p> : null}
      </section>
    </main>
  );
}

export default Login;

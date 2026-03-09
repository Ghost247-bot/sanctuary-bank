import React, { useState } from 'react';

const Icon = ({ name, size = 20, color = "currentColor" }) => {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "1.8" };
  const icons = {
    lock: <svg {...p}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
    eye: <svg {...p}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
    check: <svg {...p} strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>,
  };
  return icons[name] || <svg {...p}/>;
};

const Login = ({ navigate }) => {
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    remember: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    // Real authentication would be handled here
    // For now, redirect to dashboard for demonstration
    setTimeout(() => {
      navigate("dashboard");
      setLoading(false);
    }, 1500);
  };

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.type === "checkbox" ? e.target.checked : e.target.value
    });
  };

  return (
    <div className="page" style={{ minHeight: "100vh", display: "flex", alignItems: "center", background: "var(--ivory)" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto", width: "100%", padding: "40px 24px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "center" }}>
        {/* Left Side - Info */}
        <div>
          <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(2rem,4vw,3rem)", fontWeight: 600, color: "var(--forest)", marginBottom: 20 }}>
            Welcome Back to
            <span style={{ fontStyle: "italic", color: "var(--gold)" }}> Santuary</span>
          </h1>
          <p style={{ fontSize: "1.1rem", color: "var(--muted)", lineHeight: 1.7, marginBottom: 30 }}>
            Sign in to access your accounts, manage your finances, and take advantage of all our banking services.
          </p>
          
          <div style={{ background: "#fff", borderRadius: 12, padding: 24, border: "1px solid #eee", marginBottom: 30 }}>
            <h3 style={{ fontFamily: "var(--serif)", fontSize: "1.2rem", fontWeight: 600, color: "var(--forest)", marginBottom: 16 }}>
              Online Banking Features
            </h3>
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {[
                "24/7 account access",
                "Real-time transaction monitoring",
                "Mobile check deposit",
                "Bill pay and transfers",
                "Advanced security features"
              ].map((feature, index) => (
                <li key={index} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, fontSize: ".9rem", color: "var(--muted)" }}>
                  <Icon name="check" size={16} color="var(--jade)" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>
          
          <div style={{ textAlign: "center" }}>
            <p style={{ color: "var(--muted)", marginBottom: 12 }}>Don't have an account?</p>
            <button 
              className="btn-primary" 
              onClick={() => navigate("signup")}
              style={{ fontSize: "1rem" }}
            >
              Open Account
            </button>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <div style={{ background: "#fff", borderRadius: 16, padding: 40, border: "1px solid #eee" }}>
          <h2 style={{ fontFamily: "var(--serif)", fontSize: "1.8rem", fontWeight: 600, color: "var(--forest)", marginBottom: 30, textAlign: "center" }}>
            Sign In
          </h2>
          
          {error && (
            <div style={{ 
              background: "#fee", 
              color: "#c53030", 
              padding: 12, 
              borderRadius: 8, 
              marginBottom: 20, 
              fontSize: ".9rem",
              border: "1px solid #fcc"
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label style={{ display: "block", fontSize: ".9rem", fontWeight: 600, color: "var(--forest)", marginBottom: 6 }}>
                Username or Email
              </label>
              <input
                type="text"
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                required
                placeholder="Enter your username or email"
                style={{ width: "100%", padding: "12px 16px", fontSize: "1rem" }}
              />
            </div>
            
            <div>
              <label style={{ display: "block", fontSize: ".9rem", fontWeight: 600, color: "var(--forest)", marginBottom: 6 }}>
                Password
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter your password"
                  style={{ width: "100%", padding: "12px 16px", fontSize: "1rem", paddingRight: "45px" }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: "absolute",
                    right: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--muted)"
                  }}
                >
                  <Icon name="eye" size={18} />
                </button>
              </div>
            </div>
            
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: ".9rem" }}>
                <input
                  type="checkbox"
                  name="remember"
                  checked={formData.remember}
                  onChange={handleInputChange}
                  style={{ margin: 0 }}
                />
                Remember me
              </label>
              <button
                type="button"
                onClick={() => navigate("contact")}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--jade)",
                  cursor: "pointer",
                  fontSize: ".9rem",
                  textDecoration: "underline"
                }}
              >
                Forgot password?
              </button>
            </div>
            
            <button 
              type="submit" 
              className="btn-primary"
              disabled={loading}
              style={{ 
                fontSize: "1rem", 
                padding: "14px 28px",
                opacity: loading ? 0.7 : 1,
                cursor: loading ? "not-allowed" : "pointer"
              }}
            >
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>
          
          <div style={{ textAlign: "center", marginTop: 30, paddingTop: 20, borderTop: "1px solid #eee" }}>
            <div style={{ display: "flex", gap: 20, justifyContent: "center", fontSize: ".85rem", color: "var(--muted)" }}>
              <button
                type="button"
                onClick={() => navigate("contact")}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--jade)",
                  cursor: "pointer",
                  textDecoration: "underline"
                }}
              >
                Need help?
              </button>
              <button
                type="button"
                onClick={() => navigate("signup")}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--jade)",
                  cursor: "pointer",
                  textDecoration: "underline"
                }}
              >
                Create account
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;

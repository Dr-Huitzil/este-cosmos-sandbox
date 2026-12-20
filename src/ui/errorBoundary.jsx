import { Component } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import styles from "./errorBoundary.module.css";

/**
 * React Error Boundary to keep runtime rendering errors contained with a retry action.
 */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected rendering error occurred.",
    };
  }

  componentDidCatch(error, info) {
    console.error("[ErrorBoundary]", error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: "" });
  };

  handleReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.title || "SYSTEM INTERRUPTED";
    return (
      <div className={styles.wrap} role="alert">
        <div className={styles.card}>
          <AlertTriangle size={36} className={styles.icon} />
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.message}>{this.state.message}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.btn} onClick={this.handleReset}>
              <RotateCcw size={16} /> RETRY VIEW
            </button>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnSecondary}`}
              onClick={this.handleReload}
            >
              RELOAD APP
            </button>
          </div>
        </div>
      </div>
    );
  }
}

import { Component } from 'react';
import { logErrorToFirebase } from '../utils/errorLogger';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo);
    this.setState({ errorInfo });
    logErrorToFirebase(error, {
      source: 'ErrorBoundary',
      componentStack: errorInfo?.componentStack || null,
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: 24,
          background: '#14141f',
          border: '1px solid #c53030',
          borderRadius: 8,
          margin: 16,
          color: '#f0f0f0',
          fontFamily: 'monospace',
        }}>
          <h3 style={{ color: '#e53e3e', fontFamily: 'Oswald, sans-serif', marginBottom: 12 }}>
            Something went wrong
          </h3>
          <pre style={{ fontSize: 13, color: '#a0a0b0', whiteSpace: 'pre-wrap', marginBottom: 12 }}>
            {this.state.error?.toString()}
          </pre>
          {this.state.errorInfo?.componentStack && (
            <details style={{ fontSize: 12, color: '#6b6b7b' }}>
              <summary>Component Stack</summary>
              <pre style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>
                {this.state.errorInfo.componentStack}
              </pre>
            </details>
          )}
          <button
            onClick={() => this.setState({ hasError: false, error: null, errorInfo: null })}
            style={{
              marginTop: 12,
              padding: '8px 16px',
              background: '#d4a843',
              color: '#0a0a0f',
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
              fontFamily: 'Oswald, sans-serif',
              textTransform: 'uppercase',
              letterSpacing: 1,
            }}
          >
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

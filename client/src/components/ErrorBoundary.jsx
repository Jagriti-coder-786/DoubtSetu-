import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div id="ds" style={{ padding: 40 }}>
          <div className="frame" style={{ maxWidth: 640, margin: '40px auto' }}>
            <div className="mono accent">Recovery mode</div>
            <h2 style={{ margin: '12px 0' }}>Something interrupted rendering.</h2>
            <p>{this.state.error.message}</p>
            <button
              type="button"
              className="btn solid"
              onClick={() => {
                this.setState({ error: null });
                window.location.assign('/');
              }}
            >
              Return to DoubtSetu
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

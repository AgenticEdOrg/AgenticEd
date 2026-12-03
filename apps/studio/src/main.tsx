import { StrictMode, Component } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './shell/App';
import './shell/studio.css';

class RenderBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(_error: Error, _info: ErrorInfo) { /* No private input logging. */ }
  render() { return this.state.failed ? <main className="startup-error"><h1>Studio couldn’t open this view.</h1><p>Refresh to try again, or return to the Academy.</p><a href="/index.html">Back to Academy</a></main> : this.props.children; }
}

const root = document.getElementById('studio-app');
if (root) createRoot(root).render(<StrictMode><RenderBoundary><App /></RenderBoundary></StrictMode>);

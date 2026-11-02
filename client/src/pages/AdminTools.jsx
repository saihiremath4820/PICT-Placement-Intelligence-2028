import React from "react";
import AdminCatalog from "./AdminCatalog";

class AdminErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return <main className="admin-page placement-operations"><section className="panel admin-alert error" role="alert"><h1>Admin workspace error</h1><p>This section could not be rendered safely. Refresh the section and retry.</p><details><summary>Technical details</summary><pre>{this.state.error.message}</pre></details><button className="primary-button" onClick={() => window.location.reload()}>Reload workspace</button></section></main>;
    }
    return this.props.children;
  }
}

export default function AdminTools() {
  return <AdminErrorBoundary><AdminCatalog /></AdminErrorBoundary>;
}

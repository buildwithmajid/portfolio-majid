import React, { Component } from 'react';
import { LINKS } from '../data/content';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="min-h-screen bg-[#0B0D0E] text-[#F3F1EC] flex items-center justify-center px-6">
        <div className="max-w-md text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full border border-[#C5A267]/50 flex items-center justify-center font-editorial text-xl text-[#DEC088]">
            M
          </div>
          <h1 className="font-editorial text-3xl text-[#F3F1EC]">
            Something went wrong while rendering
          </h1>
          <p className="text-sm text-[#9FA4A8]">
            Reload the page or reach out directly via {LINKS.email}.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-10 px-5 rounded-full bg-[#C5A267] text-[#0B0D0E] text-xs font-semibold cursor-pointer"
            >
              Reload Page
            </button>
            <a
              href={LINKS.mailto}
              className="min-h-10 px-5 rounded-full border border-white/20 text-xs text-[#F3F1EC] inline-flex items-center"
            >
              Email Directly
            </a>
          </div>
        </div>
      </main>
    );
  }
}

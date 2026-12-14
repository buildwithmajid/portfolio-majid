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

  componentDidCatch(error) {
    if (typeof this.props.onError === 'function') {
      this.props.onError(error);
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;

    return (
      <main className="min-h-screen bg-[#060708] text-[#F2F0EB] flex items-center justify-center px-6">
        <div className="max-w-md text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full border border-[#D9A464]/50 flex items-center justify-center font-editorial text-xl text-[#E8C08B]">
            M
          </div>
          <h1 className="font-editorial text-3xl text-[#F2F0EB]">
            Something went wrong while rendering
          </h1>
          <p className="text-sm text-[#939AA4]">
            Reload the page or reach out directly via {LINKS.email}.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-10 px-5 rounded-full bg-[#D9A464] text-[#060708] text-xs font-semibold cursor-pointer"
            >
              Reload Page
            </button>
            <a
              href={LINKS.mailto}
              className="min-h-10 px-5 rounded-full border border-white/20 text-xs text-[#F2F0EB] inline-flex items-center"
            >
              Email Directly
            </a>
          </div>
        </div>
      </main>
    );
  }
}

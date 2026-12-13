import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import {
  clearChunkReloadAttempt,
  isStaleModuleMismatchError,
  markChunkReloadAttempt,
  shouldAutoReloadForChunkError,
} from '../utils/lazyWithRetry';

interface ErrorBoundaryState {
  hasError: boolean;
  isModuleLoadError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, isModuleLoadError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const isModuleLoadError = isStaleModuleMismatchError(error);
    return {
      hasError: true,
      isModuleLoadError,
      message: isModuleLoadError
        ? 'A recent update or brief connection interruption prevented this page from loading. Please reload to continue.'
        : error?.message || 'An unexpected application error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
    if (isStaleModuleMismatchError(error) && shouldAutoReloadForChunkError()) {
      markChunkReloadAttempt();
      window.location.reload();
    }
  }

  private handleReload = (): void => {
    clearChunkReloadAttempt();
    window.location.reload();
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#111214] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] shadow-md p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/50 text-[#702B32] dark:text-red-300 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#252525] dark:text-[#F4EFE6]">
              {this.state.isModuleLoadError ? 'Page could not be loaded' : 'Something went wrong'}
            </h1>
            <p className="text-sm text-[#252525]/75 dark:text-[#B8B2A6]">{this.state.message}</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#702B32] text-white text-sm font-semibold hover:bg-[#5A2127] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reload Page</span>
              </button>
              <a
                href="/"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E7E0D4] dark:border-[#2E3036] text-sm font-semibold text-[#252525] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#22242B]"
              >
                <Home className="w-4 h-4" />
                <span>Go to Homepage</span>
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

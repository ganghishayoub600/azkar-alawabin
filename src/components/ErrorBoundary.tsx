import { Component, ReactNode } from 'react';

export interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-dvh flex items-center justify-center p-6 bg-app-bg text-app-ink dark:bg-app-bg-dark dark:text-app-ink-dark"
        >
          <div className="w-full max-w-md rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-6 text-center shadow-lg">
            <h1 className="text-lg font-bold mb-2">حدث خطأ غير متوقع</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
              تعذّر عرض هذه الشاشة بشكل مؤقت. بياناتك وأذكارك محفوظة محلياً ويمكنك المحاولة مجدداً.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={this.handleReset}
                className="theme-bg text-white font-semibold px-5 py-2.5 rounded-2xl text-sm shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                المحاولة مجدداً
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="bg-app-inset dark:bg-app-inset-dark text-app-ink dark:text-app-ink-dark border border-slate-200 dark:border-slate-700 font-semibold px-5 py-2.5 rounded-2xl text-sm active:scale-95 transition-transform cursor-pointer"
              >
                إعادة تحميل التطبيق
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

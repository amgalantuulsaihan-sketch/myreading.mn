import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Тодорхойгүй алдаа гарлаа.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-light-surface text-light-on-surface font-body flex items-center justify-center p-lg">
          <div className="max-w-lg w-full bg-light-surface-container-lowest rounded-md border border-light-outline-variant p-xl shadow-sm flex flex-col gap-md">
            <div className="flex items-center gap-sm text-light-error">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                error
              </span>
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Системд түр саатал гарлаа
              </h1>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Хуудас ачаалах үед алдаа гарлаа. Та дахин оролдох эсвэл хуудсыг сэргээнэ үү.
            </p>
            {this.state.message && (
              <p className="font-mono text-body-sm bg-light-surface-container-low border border-light-outline-variant/50 rounded p-sm text-light-on-surface-variant break-words">
                {this.state.message}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-sm pt-xs">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-lg py-sm rounded bg-brand-blue hover:bg-brand-blue-hover text-light-on-primary font-label text-label-lg transition-colors duration-state-change"
              >
                Дахин оролдох
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-lg py-sm rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface font-label text-label-lg transition-colors duration-state-change"
              >
                Хуудас сэргээх
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

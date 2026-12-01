import React, {Component, type ErrorInfo, type ReactNode} from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {hasError: true, errorMessage: error.message};
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('LoveLink ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendly = 'Une erreur inattendue est survenue.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendly = `Synchronisation interrompue (${parsed.operationType ?? 'opération'}) : ${parsed.error}`;
        }
      } catch {
        if (this.state.errorMessage) {
          friendly = this.state.errorMessage;
        }
      }

      return (
        <div className="min-h-screen bg-[#FAF8F6] text-[#1C1719] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6DCD8] rounded-2xl p-8 shadow-sm">
            <h1 className="text-2xl font-semibold text-[#1C1719] mb-3">
              Petite pause technique
            </h1>
            <p className="text-sm text-[#5E5256] leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#9E1F3E] text-white text-sm font-medium px-5 py-2.5 hover:bg-[#841833] transition-colors cursor-pointer"
            >
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

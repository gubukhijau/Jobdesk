import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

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
    let message = error.message || 'Terjadi kesalahan tidak terduga pada aplikasi.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        message = `Operasi ${parsed.operationType || 'data'} pada ${parsed.path || 'database'} gagal: ${parsed.error}`;
      }
    } catch {
      // plain error string
    }
    return { hasError: true, errorMessage: message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
          <div className="belma-card max-w-md w-full p-8 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#FCEAEA] flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6 text-[#992C2C]" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#2C2623] mb-2">
              Terjadi Kendala Teknis
            </h1>
            <p className="text-sm text-[#70645D] mb-6 leading-relaxed break-words">
              {this.state.errorMessage}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B97D7E] text-white text-sm font-medium hover:bg-[#9B6163] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

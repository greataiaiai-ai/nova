import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Произошла непредвиденная ошибка.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (friendly.startsWith('{') && friendly.includes('operationType')) {
        friendly = 'Ошибка доступа к базе данных. Проверьте права доступа или перезайдите в аккаунт.';
      }
      return (
        <div className="min-h-screen bg-[#090711] text-[#F5F3FF] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#120E20] border border-white/10 p-6 space-y-4 text-center">
            <h2 className="font-display text-xl font-bold">Что-то пошло не так</h2>
            <p className="text-sm text-[#A69EC2]">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-xl font-medium text-white bg-gradient-to-r from-[#9147FF] to-[#FF55C8] hover:opacity-90 transition-opacity"
            >
              Перезагрузить NOVA
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

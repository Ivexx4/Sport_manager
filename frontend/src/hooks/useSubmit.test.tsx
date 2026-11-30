import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { ToastProvider, useToast } from '../components/ToastProvider';
import { useSubmit } from './useSubmit';

function TestComponent({ action, onSuccess, errorMessage }: { action: () => Promise<string>; onSuccess?: (res: string) => void; errorMessage?: string }) {
  const { saving, submit } = useSubmit();
  return (
    <div>
      <span data-testid="saving">{String(saving)}</span>
      <button onClick={() => submit(action, { onSuccess, errorMessage })}>Guardar</button>
    </div>
  );
}

function ToastConsumer() {
  const toast = useToast();
  return (
    <div>
      <button onClick={() => toast.success('Sucesso total')}>Sucesso</button>
      <button onClick={() => toast.error('Erro total')}>Erro</button>
    </div>
  );
}

describe('useSubmit & ToastProvider', () => {
  it('handles successful submit and triggers onSuccess', async () => {
    const handleSuccess = jest.fn();
    const action = jest.fn().mockResolvedValue('ok-result');

    render(
      <ToastProvider>
        <TestComponent action={action} onSuccess={handleSuccess} />
      </ToastProvider>
    );

    expect(screen.getByTestId('saving')).toHaveTextContent('false');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => {
      expect(handleSuccess).toHaveBeenCalledWith('ok-result');
    });
    expect(screen.getByTestId('saving')).toHaveTextContent('false');
  });

  it('handles failing submit and shows error toast', async () => {
    const action = jest.fn().mockRejectedValue(new Error('Erro no servidor'));

    render(
      <ToastProvider>
        <TestComponent action={action} />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => {
      expect(screen.getByText('Erro no servidor')).toBeInTheDocument();
    });
  });

  it('renders success and error toasts via useToast', () => {
    render(
      <ToastProvider>
        <ToastConsumer />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sucesso' }));
    expect(screen.getByText('Sucesso total')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Erro' }));
    expect(screen.getByText('Erro total')).toBeInTheDocument();
  });
});

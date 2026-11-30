import { render, screen } from '@testing-library/react';
import { PageHeader } from './PageHeader';

describe('PageHeader', () => {
  it('renders eyebrow, title, description, and action', () => {
    render(
      <PageHeader
        eyebrow="Clubes"
        title="Gestão de Clubes"
        description="Lista de clubes ativos."
        action={<button>Novo Clube</button>}
      />
    );

    expect(screen.getByText('Clubes')).toBeInTheDocument();
    expect(screen.getByText('Gestão de Clubes')).toBeInTheDocument();
    expect(screen.getByText('Lista de clubes ativos.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Novo Clube' })).toBeInTheDocument();
  });
});

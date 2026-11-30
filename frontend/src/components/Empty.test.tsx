import { render, screen } from '@testing-library/react';
import { Empty } from './Empty';

describe('Empty', () => {
  it('renders title, text, and icon', () => {
    render(<Empty icon={<span data-testid="icon">🏐</span>} title="Sem dados" text="Não existem registos." />);
    expect(screen.getByText('Sem dados')).toBeInTheDocument();
    expect(screen.getByText('Não existem registos.')).toBeInTheDocument();
    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });
});

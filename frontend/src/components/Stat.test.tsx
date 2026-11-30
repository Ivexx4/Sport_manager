import { render, screen, fireEvent } from '@testing-library/react';
import { Stat } from './Stat';

describe('Stat', () => {
  it('renders label, value, and triggers onClick', () => {
    const handleClick = jest.fn();
    render(<Stat icon={<span data-testid="icon">💶</span>} label="Receita" value="1.250 €" color="green" onClick={handleClick} />);

    expect(screen.getByText('Receita')).toBeInTheDocument();
    expect(screen.getByText('1.250 €')).toBeInTheDocument();
    expect(screen.getByTestId('icon')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});

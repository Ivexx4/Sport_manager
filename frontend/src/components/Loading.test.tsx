import { render, screen } from '@testing-library/react';
import { Loading } from './Loading';

describe('Loading', () => {
  it('renders loading indicator with default message', () => {
    render(<Loading />);
    expect(screen.getByText('A carregar...')).toBeInTheDocument();
  });

  it('renders the loader element', () => {
    render(<Loading />);
    const loader = document.querySelector('.loader');
    expect(loader).toBeInTheDocument();
  });
});

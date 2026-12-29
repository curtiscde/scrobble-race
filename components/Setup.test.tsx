/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import { Setup } from './Setup';

function setup(initialUser = '') {
  const onSubmit = jest.fn();
  render(<Setup initialUser={initialUser} onSubmit={onSubmit} />);
  const input = screen.getByLabelText('Last.fm username');
  const start = screen.getByRole('button', { name: 'Start the race' });
  return { onSubmit, input, start };
}

describe('Setup', () => {
  it('asks only for a username', () => {
    setup();
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/api key/i);
  });

  it('prefills the previous username', () => {
    const { input } = setup('bob');
    expect((input as HTMLInputElement).value).toBe('bob');
  });

  it('rejects an empty username', () => {
    const { onSubmit, input, start } = setup();
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(start);
    expect(screen.getByRole('alert').textContent).toBe(
      'Enter your Last.fm username.',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a username Last.fm would not allow', () => {
    const { onSubmit, input, start } = setup();
    fireEvent.change(input, { target: { value: '1bob' } });
    fireEvent.click(start);
    expect(screen.getByRole('alert').textContent).toMatch(
      /doesn't look like a Last\.fm username/,
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a trimmed, valid username', () => {
    const { onSubmit, input } = setup();
    fireEvent.change(input, { target: { value: '  bob_1 ' } });
    fireEvent.submit(input);
    expect(onSubmit).toHaveBeenCalledWith('bob_1');
  });
});

import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';

describe('App integration', () => {
  it('navigates across modes, supports weighted wheel entries, negative numbers, and persisted groups', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Dashboard renders
    expect(screen.getByRole('heading', { name: /lucky draw/i })).toBeInTheDocument();

    // Navigate to Wheel
    await user.click(screen.getByRole('button', { name: /^wheel$/i }));
    const nameInput = await screen.findByLabelText(/add a contestant name/i);
    await user.type(nameInput, 'Alice * 3{enter}');
    expect(screen.getAllByText('Alice')).toHaveLength(2);
    expect(screen.getByText('3x')).toBeInTheDocument();

    // Navigate to Number Mode and type negative min value
    await user.click(screen.getByRole('button', { name: /^number$/i }));
    const minInput = await screen.findByLabelText(/min value/i);
    await user.clear(minInput);
    await user.type(minInput, '-25');
    expect(minInput).toHaveValue('-25');

    // Navigate to Group Mode, enter members, organize, switch away and back -> draft persists
    await user.click(screen.getByRole('button', { name: /^group$/i }));
    const registry = await screen.findByLabelText(/member registry/i);
    await user.type(registry, 'Alice, Bob, Charlie, Dana');
    await user.click(screen.getByRole('button', { name: /organize teams/i }));
    expect(screen.getByText('Group 1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^dashboard$/i }));
    await user.click(screen.getByRole('button', { name: /^group$/i }));
    expect(await screen.findByLabelText(/member registry/i)).toHaveValue(
      'Alice, Bob, Charlie, Dana'
    );

    // Open and close Settings Drawer with Escape
    await user.click(screen.getByRole('button', { name: /^settings$/i }));
    expect(screen.getByRole('dialog', { name: /settings/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /settings/i })).not.toBeInTheDocument();
    });
  });
});

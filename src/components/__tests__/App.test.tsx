import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';

describe('App integration', () => {
  it('navigates across editorial modes, opens stage drawers, and persists state', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Editorial Dashboard renders
    expect(screen.getByRole('heading', { name: /chance/i })).toBeInTheDocument();

    // Navigate to Wheel and open Entries drawer
    await user.click(screen.getAllByRole('button', { name: /wheel/i })[0]);
    await user.click(await screen.findByRole('button', { name: /entries \(0\)/i }));
    const nameInput = await screen.findByLabelText(/add a contestant name/i);
    await user.type(nameInput, 'Alice * 3{enter}');
    expect(screen.getAllByText('Alice').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('3x')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('img', { name: /interactive physics lottery wheel/i })).toBeInTheDocument();

    // Navigate to Number Mode, open Configure drawer, type negative min value
    await user.click(screen.getAllByRole('button', { name: /number/i })[0]);
    await user.click(await screen.findByRole('button', { name: /configure & batches/i }));
    const minInput = await screen.findByLabelText(/min value/i);
    await user.clear(minInput);
    await user.type(minInput, '-25');
    expect(minInput).toHaveValue('-25');
    await user.keyboard('{Escape}');

    // Navigate to Group Mode, open Configure drawer, organize, switch away and back -> persists
    await user.click(screen.getAllByRole('button', { name: /group/i })[0]);
    await user.click(await screen.findByRole('button', { name: /configure \(0\)/i }));
    const registry = await screen.findByLabelText(/member registry/i);
    await user.type(registry, 'Alice, Bob, Charlie, Dana');
    await user.click(screen.getByRole('button', { name: /organize teams/i }));
    expect(await screen.findByText('Group 1')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /dashboard/i })[0]);
    await user.click(screen.getAllByRole('button', { name: /group/i })[0]);
    await user.click(await screen.findByRole('button', { name: /configure \(4\)/i }));
    expect(await screen.findByLabelText(/member registry/i)).toHaveValue(
      'Alice, Bob, Charlie, Dana'
    );
    await user.keyboard('{Escape}');

    // Open and close Settings Drawer with Escape
    await user.click(screen.getByRole('button', { name: /^settings$/i }));
    expect(screen.getByRole('dialog', { name: /settings/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /settings/i })).not.toBeInTheDocument();
    });
  });
});

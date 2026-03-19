import { render, type RenderOptions, type RenderResult } from '@testing-library/react';
import { type ReactElement } from 'react';

/**
 * Custom render function that wraps components with necessary providers.
 * Extend this as the app adds more providers (theme, auth context, etc.).
 */
function customRender(
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
): RenderResult {
  return render(ui, {
    ...options,
  });
}

export { customRender as render };
export { screen, fireEvent, waitFor, within, act } from '@testing-library/react';
export { default as userEvent } from '@testing-library/user-event';

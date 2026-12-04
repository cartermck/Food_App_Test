import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/preact';

// Remove rendered screens between tests.
afterEach(() => cleanup());

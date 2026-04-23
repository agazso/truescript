import { Effect } from './effect.js';

/**
 * FileSystem error type
 */
export interface FileSystemError {
  _tag: 'FileSystemError';
  code: string;
  path: string;
  message: string;
}

/**
 * FileSystem effect service
 * Provides effectful file system operations
 */
export const FileSystem = {
  /**
   * Read a file as text (UTF-8 encoding)
   */
  readFile(path: string): Effect<string, FileSystemError> {
    return Effect.fromPromise<string, FileSystemError>(
      async () => {
        const fs = await import('fs/promises');
        return fs.readFile(path, { encoding: 'utf-8' });
      },
      (e) => mapError(path, e)
    );
  },
};

function mapError(path: string, e: unknown): FileSystemError {
  const nodeError = e as NodeJS.ErrnoException;
  return {
    _tag: 'FileSystemError',
    code: nodeError.code ?? 'UNKNOWN',
    path,
    message: nodeError.message ?? `Error reading ${path}`,
  };
}

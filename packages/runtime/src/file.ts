import { Effect } from './effect.js';

/**
 * File error types
 */
export interface FileNotFoundError {
  _tag: 'FileNotFoundError';
  path: string;
  message: string;
}

export interface FilePermissionError {
  _tag: 'FilePermissionError';
  path: string;
  message: string;
}

export interface FileIOError {
  _tag: 'FileIOError';
  path: string;
  message: string;
}

export type FileError = FileNotFoundError | FilePermissionError | FileIOError;

/**
 * File encoding options
 */
export type FileEncoding = 'utf-8' | 'utf-16' | 'base64' | 'binary';

/**
 * File read options
 */
export interface ReadOptions {
  encoding?: FileEncoding;
}

/**
 * File write options
 */
export interface WriteOptions {
  encoding?: FileEncoding;
  append?: boolean;
  createDirectory?: boolean;
}

/**
 * File stats
 */
export interface FileStats {
  size: number;
  isFile: boolean;
  isDirectory: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

/**
 * File effect service
 * Provides effectful file system operations
 *
 * Note: This is a Node.js implementation. Browser support would require
 * different implementations (e.g., File System Access API).
 */
export const File = {
  /**
   * Read a file as text
   */
  read(path: string, options?: ReadOptions): Effect<string, FileError> {
    return Effect.fromPromise<string, FileError>(
      async () => {
        const fs = await import('fs/promises');
        const encoding = options?.encoding ?? 'utf-8';
        return fs.readFile(path, { encoding: encoding as BufferEncoding });
      },
      (e) => mapNodeError(path, e)
    );
  },

  /**
   * Read a file as bytes
   */
  readBytes(path: string): Effect<Uint8Array, FileError> {
    return Effect.fromPromise<Uint8Array, FileError>(
      async () => {
        const fs = await import('fs/promises');
        const buffer = await fs.readFile(path);
        return new Uint8Array(buffer);
      },
      (e) => mapNodeError(path, e)
    );
  },

  /**
   * Read a JSON file
   */
  readJson<T = unknown>(path: string): Effect<T, FileError> {
    return File.read(path).map((content) => JSON.parse(content) as T);
  },

  /**
   * Write text to a file
   */
  write(
    path: string,
    content: string,
    options?: WriteOptions
  ): Effect<void, FileError> {
    return Effect.fromPromise<void, FileError>(
      async () => {
        const fs = await import('fs/promises');
        const nodePath = await import('path');

        if (options?.createDirectory) {
          const dir = nodePath.dirname(path);
          await fs.mkdir(dir, { recursive: true });
        }

        const flag = options?.append ? 'a' : 'w';
        const encoding = options?.encoding ?? 'utf-8';
        await fs.writeFile(path, content, {
          encoding: encoding as BufferEncoding,
          flag,
        });
      },
      (e) => mapNodeError(path, e)
    );
  },

  /**
   * Write bytes to a file
   */
  writeBytes(
    path: string,
    content: Uint8Array,
    options?: WriteOptions
  ): Effect<void, FileError> {
    return Effect.fromPromise<void, FileError>(
      async () => {
        const fs = await import('fs/promises');
        const nodePath = await import('path');

        if (options?.createDirectory) {
          const dir = nodePath.dirname(path);
          await fs.mkdir(dir, { recursive: true });
        }

        const flag = options?.append ? 'a' : 'w';
        await fs.writeFile(path, content, { flag });
      },
      (e) => mapNodeError(path, e)
    );
  },

  /**
   * Write JSON to a file
   */
  writeJson(
    path: string,
    content: unknown,
    options?: WriteOptions & { pretty?: boolean }
  ): Effect<void, FileError> {
    const json = options?.pretty
      ? JSON.stringify(content, null, 2)
      : JSON.stringify(content);
    return File.write(path, json, options);
  },

  /**
   * Append text to a file
   */
  append(path: string, content: string): Effect<void, FileError> {
    return File.write(path, content, { append: true });
  },

  /**
   * Check if a file exists
   */
  exists(path: string): Effect<boolean, never> {
    return Effect.fromPromise<boolean, never>(
      async () => {
        const fs = await import('fs/promises');
        try {
          await fs.access(path);
          return true;
        } catch {
          return false;
        }
      },
      () => false as never
    );
  },

  /**
   * Delete a file
   */
  delete(path: string): Effect<void, FileError> {
    return Effect.fromPromise<void, FileError>(
      async () => {
        const fs = await import('fs/promises');
        await fs.unlink(path);
      },
      (e) => mapNodeError(path, e)
    );
  },

  /**
   * Delete a directory
   */
  deleteDir(path: string, recursive?: boolean): Effect<void, FileError> {
    return Effect.fromPromise<void, FileError>(
      async () => {
        const fs = await import('fs/promises');
        await fs.rm(path, { recursive: recursive ?? false });
      },
      (e) => mapNodeError(path, e)
    );
  },

  /**
   * Copy a file
   */
  copy(source: string, destination: string): Effect<void, FileError> {
    return Effect.fromPromise<void, FileError>(
      async () => {
        const fs = await import('fs/promises');
        await fs.copyFile(source, destination);
      },
      (e) => mapNodeError(source, e)
    );
  },

  /**
   * Move/rename a file
   */
  move(source: string, destination: string): Effect<void, FileError> {
    return Effect.fromPromise<void, FileError>(
      async () => {
        const fs = await import('fs/promises');
        await fs.rename(source, destination);
      },
      (e) => mapNodeError(source, e)
    );
  },

  /**
   * Create a directory
   */
  mkdir(path: string, recursive?: boolean): Effect<void, FileError> {
    return Effect.fromPromise<void, FileError>(
      async () => {
        const fs = await import('fs/promises');
        await fs.mkdir(path, { recursive: recursive ?? false });
      },
      (e) => mapNodeError(path, e)
    );
  },

  /**
   * List directory contents
   */
  readDir(path: string): Effect<string[], FileError> {
    return Effect.fromPromise<string[], FileError>(
      async () => {
        const fs = await import('fs/promises');
        return fs.readdir(path);
      },
      (e) => mapNodeError(path, e)
    );
  },

  /**
   * Get file stats
   */
  stat(path: string): Effect<FileStats, FileError> {
    return Effect.fromPromise<FileStats, FileError>(
      async () => {
        const fs = await import('fs/promises');
        const stats = await fs.stat(path);
        return {
          size: stats.size,
          isFile: stats.isFile(),
          isDirectory: stats.isDirectory(),
          createdAt: stats.birthtime,
          modifiedAt: stats.mtime,
        };
      },
      (e) => mapNodeError(path, e)
    );
  },
};

/**
 * Map Node.js errors to FileError
 */
function mapNodeError(path: string, e: unknown): FileError {
  if (e && typeof e === 'object' && 'code' in e) {
    const nodeError = e as NodeJS.ErrnoException;

    switch (nodeError.code) {
      case 'ENOENT':
        return {
          _tag: 'FileNotFoundError',
          path,
          message: `File not found: ${path}`,
        };
      case 'EACCES':
      case 'EPERM':
        return {
          _tag: 'FilePermissionError',
          path,
          message: `Permission denied: ${path}`,
        };
      default:
        return {
          _tag: 'FileIOError',
          path,
          message: nodeError.message ?? `IO error: ${path}`,
        };
    }
  }

  return {
    _tag: 'FileIOError',
    path,
    message: e instanceof Error ? e.message : `Unknown error: ${path}`,
  };
}

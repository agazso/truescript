import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { spawn } from 'child_process';
import { compile, formatDiagnostic } from '@truescript/compiler';

/**
 * Run command options
 */
export interface RunOptions {
  skipTypeCheck?: boolean;
  skipEffectCheck?: boolean;
  keepGenerated?: boolean;
}

/**
 * Compile and run a Truescript file
 */
export async function runCommand(
  inputPath: string,
  args: string[] = [],
  options: RunOptions = {}
): Promise<number> {
  try {
    // Read input file
    const absolutePath = path.resolve(inputPath);
    const source = await fs.readFile(absolutePath, 'utf-8');

    // Compile
    const result = compile(source, {
      skipTypeCheck: options.skipTypeCheck,
      skipEffectCheck: options.skipEffectCheck,
    });

    // Report errors
    if (!result.success || result.errors.length > 0) {
      for (const error of result.errors) {
        console.error(formatDiagnostic(error, source, inputPath));
        console.error('');
      }
      return 1;
    }

    if (!result.output) {
      console.error('No output generated');
      return 1;
    }

    // Create temporary file for execution
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'truescript-'));
    const baseName = path.basename(inputPath, path.extname(inputPath));
    const tsPath = path.join(tmpDir, `${baseName}.ts`);

    try {
      // Write compiled TypeScript
      await fs.writeFile(tsPath, result.output, 'utf-8');

      // Execute with tsx (TypeScript execution)
      const exitCode = await executeTypeScript(tsPath, args);

      return exitCode;
    } finally {
      // Clean up temporary files
      if (!options.keepGenerated) {
        try {
          await fs.rm(tmpDir, { recursive: true });
        } catch {
          // Ignore cleanup errors
        }
      } else {
        console.log(`Generated file: ${tsPath}`);
      }
    }
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Error: ${error.message}`);
    } else {
      console.error('Unknown error occurred');
    }
    return 1;
  }
}

/**
 * Execute TypeScript file using tsx or ts-node
 */
async function executeTypeScript(filePath: string, args: string[]): Promise<number> {
  return new Promise((resolve) => {
    // Try tsx first (faster), fall back to ts-node, then node with loader
    const runners = [
      { cmd: 'npx', args: ['tsx', filePath, ...args] },
      { cmd: 'npx', args: ['ts-node', '--esm', filePath, ...args] },
      { cmd: 'node', args: ['--loader', 'ts-node/esm', filePath, ...args] },
    ];

    let currentRunner = 0;

    function tryRunner(): void {
      if (currentRunner >= runners.length) {
        console.error('Failed to execute TypeScript. Please install tsx or ts-node.');
        resolve(1);
        return;
      }

      const { cmd, args: runnerArgs } = runners[currentRunner]!;

      const proc = spawn(cmd, runnerArgs, {
        stdio: 'inherit',
        shell: true,
      });

      proc.on('error', () => {
        // Try next runner
        currentRunner++;
        tryRunner();
      });

      proc.on('close', (code) => {
        resolve(code ?? 0);
      });
    }

    tryRunner();
  });
}

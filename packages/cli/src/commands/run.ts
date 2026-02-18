import * as fs from 'fs/promises';
import * as path from 'path';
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

    // Add main() execution if the file exports a main function
    let output = result.output;
    if (output.includes('export const main')) {
      output += `\n\n// Auto-run main\nmain().runOrThrow().catch((e) => { console.error(e); process.exit(1); });\n`;
    }

    // Output to dist directory, preserving folder structure relative to cwd
    const cwd = process.cwd();
    const relativePath = path.relative(cwd, absolutePath);
    const baseName = path.basename(relativePath, path.extname(relativePath));
    const relativeDir = path.dirname(relativePath);
    const outputDir = path.join(cwd, 'dist', relativeDir);
    const tsPath = path.join(outputDir, `${baseName}.ts`);

    try {
      // Create output directory
      await fs.mkdir(outputDir, { recursive: true });

      // Write compiled TypeScript
      await fs.writeFile(tsPath, output, 'utf-8');

      // Execute with tsx (TypeScript execution)
      const exitCode = await executeTypeScript(tsPath, args);

      return exitCode;
    } finally {
      // Clean up generated file unless requested to keep
      if (!options.keepGenerated) {
        try {
          await fs.unlink(tsPath);
          // Try to remove empty directories
          await fs.rmdir(outputDir).catch(() => {});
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
  // Use local tsx from node_modules (installed in root package.json)
  const localTsx = path.join(process.cwd(), 'node_modules', '.bin', 'tsx');

  return new Promise((resolve) => {
    // Try local tsx first, then npx tsx, then ts-node
    const runners = [
      { cmd: localTsx, args: [filePath, ...args] },
      { cmd: 'npx', args: ['tsx', filePath, ...args] },
      { cmd: 'npx', args: ['ts-node', '--esm', filePath, ...args] },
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

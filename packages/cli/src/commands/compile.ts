import * as fs from 'fs/promises';
import * as path from 'path';
import { compile, formatDiagnostic } from '@truescript/compiler';

/**
 * Compile command options
 */
export interface CompileOptions {
  output?: string;
  watch?: boolean;
  skipTypeCheck?: boolean;
  skipEffectCheck?: boolean;
}

/**
 * Compile a Truescript file to TypeScript
 */
export async function compileCommand(
  inputPath: string,
  options: CompileOptions = {}
): Promise<boolean> {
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
      return false;
    }

    // Determine output path
    let outputPath: string;
    if (options.output) {
      outputPath = path.resolve(options.output);
    } else {
      // Replace .trs extension with .ts
      const ext = path.extname(inputPath);
      const baseName = path.basename(inputPath, ext);
      const dir = path.dirname(absolutePath);
      outputPath = path.join(dir, `${baseName}.ts`);
    }

    // Write output
    if (result.output) {
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(outputPath, result.output, 'utf-8');
      console.log(`Compiled ${inputPath} -> ${outputPath}`);
    }

    return true;
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Error: ${error.message}`);
    } else {
      console.error('Unknown error occurred');
    }
    return false;
  }
}

/**
 * Compile multiple files
 */
export async function compileFiles(
  inputPaths: string[],
  options: CompileOptions = {}
): Promise<boolean> {
  let allSuccess = true;

  for (const inputPath of inputPaths) {
    const success = await compileCommand(inputPath, options);
    if (!success) {
      allSuccess = false;
    }
  }

  return allSuccess;
}

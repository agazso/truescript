import * as fs from 'fs/promises';
import * as path from 'path';
import { parseOnly, check, formatDiagnostic } from '@truescript/compiler';

/**
 * Check command options
 */
export interface CheckOptions {
  skipEffectCheck?: boolean;
}

/**
 * Type check a Truescript file without emitting
 */
export async function checkCommand(
  inputPath: string,
  options: CheckOptions = {}
): Promise<boolean> {
  try {
    // Read input file
    const absolutePath = path.resolve(inputPath);
    const source = await fs.readFile(absolutePath, 'utf-8');

    // Parse
    const parseResult = parseOnly(source);

    if (parseResult.error) {
      console.error(formatDiagnostic(parseResult.error, source, inputPath));
      return false;
    }

    if (!parseResult.ast) {
      console.error('Failed to parse file');
      return false;
    }

    // Type check
    const errors = check(parseResult.ast);

    // Filter out effect errors if requested
    const filteredErrors = options.skipEffectCheck
      ? errors.filter((e) => e.name !== 'EffectError')
      : errors;

    if (filteredErrors.length > 0) {
      for (const error of filteredErrors) {
        console.error(formatDiagnostic(error, source, inputPath));
        console.error('');
      }
      return false;
    }

    console.log(`✓ ${inputPath} - no errors`);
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
 * Check multiple files
 */
export async function checkFiles(
  inputPaths: string[],
  options: CheckOptions = {}
): Promise<boolean> {
  let allSuccess = true;
  let errorCount = 0;
  let successCount = 0;

  for (const inputPath of inputPaths) {
    const success = await checkCommand(inputPath, options);
    if (success) {
      successCount++;
    } else {
      errorCount++;
      allSuccess = false;
    }
  }

  console.log('');
  console.log(`Checked ${inputPaths.length} file(s): ${successCount} passed, ${errorCount} failed`);

  return allSuccess;
}

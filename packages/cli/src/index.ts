#!/usr/bin/env node

import { compileCommand, compileFiles } from './commands/compile.js';
import { checkCommand, checkFiles } from './commands/check.js';
import { runCommand } from './commands/run.js';

const VERSION = '0.1.0';

const HELP = `
Truescript Compiler v${VERSION}

USAGE:
  truescript <command> [options] <files...>

COMMANDS:
  compile <files...>   Compile .trs files to TypeScript
  check <files...>     Type check files without emitting
  run <file>           Compile and execute a file
  help                 Show this help message
  version              Show version information

OPTIONS:
  -o, --output <path>    Output path (compile only)
  -w, --watch            Watch mode (compile only)
  --skip-type-check      Skip type checking
  --skip-effect-check    Skip effect checking
  -k, --keep-generated   Keep generated files (run only)
  -h, --help             Show help for a command

EXAMPLES:
  truescript compile src/main.trs
  truescript compile src/*.trs -o dist/
  truescript check src/**/*.trs
  truescript run examples/hello.trs
  truescript run src/main.trs -- --arg1 --arg2

TRUESCRIPT FEATURES:
  - No null (only undefined)
  - No implicit type coercion
  - Pure functions by default
  - Effect system for side effects
  - Only strict equality (===)
  - TypeScript compatibility

FILE EXTENSION:
  .trs - Truescript source files

For more information, visit: https://github.com/truescript/truescript
`;

interface CLIOptions {
  output?: string;
  watch?: boolean;
  skipTypeCheck?: boolean;
  skipEffectCheck?: boolean;
  keepGenerated?: boolean;
  help?: boolean;
}

function parseArgs(args: string[]): {
  command: string;
  files: string[];
  options: CLIOptions;
  programArgs: string[];
} {
  const options: CLIOptions = {};
  const files: string[] = [];
  let command = '';
  let programArgs: string[] = [];

  let i = 0;

  // First argument is the command
  if (args.length > 0 && !args[0]!.startsWith('-')) {
    command = args[0]!;
    i = 1;
  }

  while (i < args.length) {
    const arg = args[i]!;

    // Check for program args separator
    if (arg === '--') {
      programArgs = args.slice(i + 1);
      break;
    }

    if (arg === '-o' || arg === '--output') {
      options.output = args[++i];
    } else if (arg === '-w' || arg === '--watch') {
      options.watch = true;
    } else if (arg === '--skip-type-check') {
      options.skipTypeCheck = true;
    } else if (arg === '--skip-effect-check') {
      options.skipEffectCheck = true;
    } else if (arg === '-k' || arg === '--keep-generated') {
      options.keepGenerated = true;
    } else if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg.startsWith('-')) {
      console.error(`Unknown option: ${arg}`);
      process.exit(1);
    } else {
      files.push(arg);
    }

    i++;
  }

  return { command, files, options, programArgs };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log(HELP);
    process.exit(0);
  }

  const { command, files, options, programArgs } = parseArgs(args);

  if (options.help) {
    console.log(HELP);
    process.exit(0);
  }

  switch (command) {
    case 'compile': {
      if (files.length === 0) {
        console.error('Error: No input files specified');
        console.error('Usage: truescript compile <files...>');
        process.exit(1);
      }

      const success = await compileFiles(files, {
        output: options.output,
        watch: options.watch,
        skipTypeCheck: options.skipTypeCheck,
        skipEffectCheck: options.skipEffectCheck,
      });

      process.exit(success ? 0 : 1);
      break;
    }

    case 'check': {
      if (files.length === 0) {
        console.error('Error: No input files specified');
        console.error('Usage: truescript check <files...>');
        process.exit(1);
      }

      const success = await checkFiles(files, {
        skipEffectCheck: options.skipEffectCheck,
      });

      process.exit(success ? 0 : 1);
      break;
    }

    case 'run': {
      if (files.length === 0) {
        console.error('Error: No input file specified');
        console.error('Usage: truescript run <file>');
        process.exit(1);
      }

      if (files.length > 1) {
        console.error('Error: Can only run one file at a time');
        process.exit(1);
      }

      const exitCode = await runCommand(files[0]!, programArgs, {
        skipTypeCheck: options.skipTypeCheck,
        skipEffectCheck: options.skipEffectCheck,
        keepGenerated: options.keepGenerated,
      });

      process.exit(exitCode);
      break;
    }

    case 'help':
      console.log(HELP);
      process.exit(0);
      break;

    case 'version':
      console.log(`Truescript v${VERSION}`);
      process.exit(0);
      break;

    default:
      // If no command, treat first arg as file to run
      if (command && !command.startsWith('-')) {
        const exitCode = await runCommand(command, [...files, ...programArgs], {
          skipTypeCheck: options.skipTypeCheck,
          skipEffectCheck: options.skipEffectCheck,
          keepGenerated: options.keepGenerated,
        });
        process.exit(exitCode);
      }

      console.error(`Unknown command: ${command}`);
      console.error('Run "truescript help" for usage information');
      process.exit(1);
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});

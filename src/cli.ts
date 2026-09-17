import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { formatTable, parseHeaderFile } from './cookies.ts';

const HELP = `Usage: cookieparse [--json] <headers.txt>

Read newline-delimited Set-Cookie headers and print a table.
Options:
  --json       emit parsed records as JSON
  -h, --help   show this message`;

function main(argv: string[]): number {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        help: { type: 'boolean', short: 'h' },
        json: { type: 'boolean' },
      },
    });
    if (values.help) {
      console.log(HELP);
      return 0;
    }
    if (positionals.length !== 1) {
      console.error('cookieparse: expected one header file');
      return 2;
    }
    const text = readFileSync(positionals[0], 'utf8');
    const cookies = parseHeaderFile(text);
    console.log(values.json ? JSON.stringify(cookies, null, 2) : formatTable(cookies));
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`cookieparse: ${message}`);
    return 1;
  }
}

process.exitCode = main(process.argv.slice(2));

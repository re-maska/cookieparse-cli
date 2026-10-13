# cookieparse-cli

A small TypeScript reader for `Set-Cookie` response headers. It turns a newline-delimited header dump into a fixed-width table, retaining flags, scope, and expiry. The parser is intended for inspection rather than cookie storage.

## Motivation

Response header dumps are awkward to compare by eye, especially when several cookies use similar names but different paths or expiry rules. A narrow table makes those differences visible without opening a browser inspector.

## Behavior

- Reads one header per line; blank lines and `#` comments are skipped.
- Accepts an optional `Set-Cookie:` prefix on each line.
- Splits the cookie pair from attributes at the first semicolon.
- Keeps recognized attributes in a lowercase key map.
- Normalizes `Expires` to an ISO timestamp when the date is valid.
- Parses `Max-Age` as a signed integer when the value is numeric.
- Emits a fixed-width table with name, value, domain, path, expiry, and flags.

## Usage

```sh
node --experimental-strip-types src/cli.ts headers.txt
```

Example input:

```text
Set-Cookie: sid=abc123; Path=/; Secure; HttpOnly; SameSite=Lax
Set-Cookie: theme=dark; Max-Age=3600; Expires=Wed, 21 Oct 2015 07:28:00 GMT
```

Output:

```text
Name   Value   Domain  Path  Expires                    Flags
sid    abc123  -       /     -                          Secure,HttpOnly,SameSite=Lax
theme  dark    -       -     2015-10-21T07:28:00.000Z   Max-Age=3600
```

## Edge cases and limits

- An unparseable `Expires` value appears as `invalid` in the table.
- `Max-Age` is reported alongside `Expires`; the parser does not resolve precedence.
- Quoted cookie values are unquoted, but embedded escapes are left untouched.
- Duplicate attribute names keep the last value seen.
- The parser does not validate cookie values against browser storage rules.

## Tests

```sh
npm test
```

The tests use `node:test` and cover prefixes, flags, expiry normalization, malformed pairs, file comments, and table output.

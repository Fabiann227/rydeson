import type { z } from 'zod';

type Issue = z.core.$ZodIssue;

function valueAt(root: unknown, path: PropertyKey[]): unknown {
  let current = root;
  for (const key of path) {
    if (current === null || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<PropertyKey, unknown>)[key];
  }
  return current;
}

/** A stable reason code for one schema issue. Texts are in the catalogue under `validation`. */
function reasonFor(issue: Issue, body: unknown): string {
  switch (issue.code) {
    case 'custom':
      // Refinements in the feature schemas put their reason code in the message.
      return issue.message;
    case 'invalid_type':
      if (valueAt(body, issue.path) === undefined) {
        return 'required';
      }
      return issue.expected === 'int' ? 'not_integer' : 'invalid_type';
    case 'too_small':
      return 'too_small';
    case 'too_big':
      return 'too_big';
    case 'invalid_format':
      return 'invalid_format';
    case 'invalid_value':
    case 'invalid_union':
      return 'invalid_value';
    case 'unrecognized_keys':
      return 'unknown_field';
    default:
      return 'invalid';
  }
}

/**
 * Maps schema issues to the `fields` object of the error shape: dotted request paths
 * (`items.2.quantity`) to reason codes. The first issue per path wins.
 */
export function fieldErrorsFromZod(error: z.ZodError, body: unknown): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const reason = reasonFor(issue, body);
    const paths =
      issue.code === 'unrecognized_keys'
        ? issue.keys.map((key) => [...issue.path, key].join('.'))
        : [issue.path.join('.') || '_'];
    for (const path of paths) {
      fields[path] ??= reason;
    }
  }
  return fields;
}

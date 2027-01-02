import { notFound } from 'next/navigation';

export type AnswerOf<
  Operation extends { readonly responses: { readonly 200: { readonly content: unknown } } },
> = Operation['responses'][200]['content'] extends { readonly 'application/json': infer Body }
  ? Body
  : never;

export interface Answer<Data> {
  readonly data?: Data | undefined;
  readonly response: Response;
}

export function found<Data>({ data, response }: Answer<Data>, what: string): Data {
  if (response.status === 404) {
    notFound();
  }
  if (data === undefined) {
    throw new Error(`the API answered ${response.status} for ${what}`);
  }
  return data;
}

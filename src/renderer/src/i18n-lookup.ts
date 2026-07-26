export function resolveTranslation(
  dictionary: Record<string, string>,
  language: string,
  key: string,
  development: boolean
): string {
  const template = dictionary[key]
  if (template !== undefined) return template
  if (development) {
    throw new Error(`Отсутствует перевод «${key}» для языка «${language}».`)
  }
  return key
}

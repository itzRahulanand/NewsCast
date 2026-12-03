/** Returns a normalised http(s) URL, or an error message for the user. */
export function validateArticleUrl(raw: string): { url: string } | { error: string } {
  const value = raw.trim()
  if (!value) return { error: 'Paste a link to a news article.' }
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`
  try {
    const url = new URL(withScheme)
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.'))
      throw new Error()
    return { url: url.toString() }
  } catch {
    return { error: "That doesn't look like a web link. Copy the full address of the article." }
  }
}

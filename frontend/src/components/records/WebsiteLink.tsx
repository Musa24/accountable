/** "northwind.example" for "https://northwind.example/". */
export function siteName(url: string): string {
  return url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/\/$/, '')
}

/**
 * An organization's website, opening in a new tab (spec 2.1). Only an http or https address
 * becomes a link: the backend keeps any scheme it's given, and a link such as javascript://
 * shouldn't be one click away.
 */
export function WebsiteLink({ url }: { url: string }) {
  if (!/^https?:\/\//i.test(url)) return <>{url}</>
  return (
    <a href={url} target="_blank" rel="noreferrer" className="link">
      {siteName(url)}
    </a>
  )
}

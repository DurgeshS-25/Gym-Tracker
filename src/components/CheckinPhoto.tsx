// A check-in photo from a signed URL, with a placeholder while it loads or fails.

export default function CheckinPhoto({ url, alt }: { url: string | undefined; alt: string }) {
  if (!url) {
    return <div className="aspect-[4/5] w-full animate-pulse rounded-xl bg-white/5" aria-label="Loading photo" />
  }
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      className="aspect-[4/5] w-full rounded-xl bg-white/5 object-cover"
    />
  )
}

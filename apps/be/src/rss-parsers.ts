export type ParsedChannel = {
  title: string;
  link: string;
  description?: string;
  favicon_url?: string;
  feed_url: string;
};

export type ParsedItem = {
  title: string;
  link: string;
  pub_date: Date;
};

// Helper function to extract content between XML tags
const getTagContent = (xml: string, tag: string): string => {
  const regex = new RegExp(
    `<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></${tag}>|<${tag}[^>]*>([\\s\\S]*?)</${tag}>`,
  );
  const match = xml.match(regex);
  return match ? (match[1] || match[2] || "").trim() : "";
};

// Helper to extract link from either <link>text</link> or <link href="..." />
const getLink = (xml: string): string => {
  const content = getTagContent(xml, "link");
  if (content) return content;
  const match = xml.match(/<link[^>]+href=["']([^"']+)["']/);
  return match ? match[1] || "" : "";
};

export const parseFeedItems = async (
  feed_url: string,
): Promise<ParsedItem[]> => {
  const response = await fetch(feed_url);
  const text = await response.text();

  const items: ParsedItem[] = [];

  // Extract all items (the tag can be <item> or <entry>)
  // Updated regex to handle attributes in item/entry tags
  const itemRegex =
    /<item[^>]*>([\s\S]*?)<\/item>|<entry[^>]*>([\s\S]*?)<\/entry>/g;
  let itemMatch: RegExpExecArray | null;

  while ((itemMatch = itemRegex.exec(text)) !== null) {
    const itemXml = itemMatch[1] || itemMatch[2] || "";
    // Handle various date formats (pubDate for RSS, updated/published for Atom)
    const dateStr =
      getTagContent(itemXml, "pubDate") ||
      getTagContent(itemXml, "updated") ||
      getTagContent(itemXml, "published");

    items.push({
      title: getTagContent(itemXml, "title"),
      link: getLink(itemXml),
      pub_date: dateStr ? new Date(dateStr) : new Date(),
    });
  }

  return items;
};

export const parseFeedInfo = async (feed_url: string) => {
  const response = await fetch(feed_url);
  const text = await response.text();

  // Find the metadata section.
  // RSS usually has <channel>... items ...</channel>
  // Atom has <feed>... items ...</feed>
  // We want to extract metadata that appears BEFORE the first item/entry to avoid false matches from items.
  let metadataXml = text;
  const firstItemRawIndex = text.search(/<item|<entry/);
  if (firstItemRawIndex !== -1) {
    metadataXml = text.substring(0, firstItemRawIndex);
  } else {
    // If no items found, maybe try to check inside channel if it exists,
    // though usually items are inside channel.
    // If text has <channel>, let's scope to it just in case, but usually pre-item split covers it.
    const channelMatch = text.match(/<channel[^>]*>([\s\S]*?)<\/channel>/);
    if (channelMatch) {
      metadataXml = channelMatch[1];
    }
  }

  const feed: ParsedChannel = {
    title: getTagContent(metadataXml, "title") || new URL(feed_url).hostname,
    link: getLink(metadataXml) || new URL(feed_url).hostname,
    description:
      getTagContent(metadataXml, "description") ||
      getTagContent(metadataXml, "subtitle") ||
      "",
    favicon_url: `https://www.google.com/s2/favicons?domain=${
      new URL(feed_url).hostname
    }`,
    feed_url,
  };

  return feed;
};

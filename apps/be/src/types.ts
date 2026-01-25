export type Item = {
  id: string;
  title: string;
  link: string;
  pub_date: Date;
  embedding: number[];
};

export type Source = {
  id: string;
  title: string;
  favicon_url?: string;
  description?: string;
  // url of the website
  link: string;
  // url of the rss feed
  feed_url: string;

  next_run_date: Date;
};

export type User = {
  id: string;
  user_embedding: number[];
  created_at: Date;
};

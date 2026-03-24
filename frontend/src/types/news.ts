export interface NewsArticle {
  id: string;
  title: string;
  description: string;
  url: string;
  source: string;
  published_at: string; // ISO 8601 datetime string
  symbol: string;
}

export interface NewsResponse {
  symbol: string;
  articles: NewsArticle[];
}

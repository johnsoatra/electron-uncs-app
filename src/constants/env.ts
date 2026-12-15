const ENV = {
  APP_URL: process.env.APP_URL ?? '',
  APP_DOMAINS: process.env.APP_DOMAINS?.split(',') ?? [],
} as const;

export default ENV;
